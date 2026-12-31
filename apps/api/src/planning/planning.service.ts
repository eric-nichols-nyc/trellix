import {
  BadGatewayException,
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from "@nestjs/common";
import type { PlanningRun, Prisma } from "../../generated/prisma/client";
import { planWithAgent } from "../agents/board-planner/agent";
import type { Plan } from "../agents/board-planner/schema";
// biome-ignore lint/style/useImportType: Nest DI
import { BoardsService, boardRequestId } from "../boards/boards.service";
import { randomShortLink } from "../common/short-link";
// biome-ignore lint/style/useImportType: Nest DI
import { PrismaService } from "../prisma/prisma.service";
import { findBoardPhotos, recordSelection } from "../unsplash/background";
import { PersonalEdits } from "./personal-edits";
import { Planner } from "./planner";
import {
  decisionSchema,
  type PlanningRequest,
  type Progress,
} from "./planning.schema";
import { availability, planningKey, withBudget } from "./planning-budget";
import { applyChanges, digest, review, snapshot } from "./refinement";

const lifetime = 30 * 60 * 1000;
const transaction = {
  isolationLevel: "Serializable",
  timeout: 30_000,
} as const;
const conflict = () =>
  new ConflictException(
    "Planning session changed or expired. Start a new plan."
  );
function key(run: PlanningRun) {
  return {
    ownerId: run.ownerId,
    requestId: run.requestId,
    finished: false,
    expiresAt: { gt: new Date() },
    revision: run.revision,
  };
}
function ready(run: PlanningRun) {
  return {
    type: "ready",
    boardKey: run.boardId,
    revision: run.revision,
    expiresAt: run.expiresAt,
  };
}
type Generate = Extract<PlanningRequest, { action: "generate" }>;

function boardLists(
  plan: Plan,
  covers?: ReadonlyMap<Plan["lists"][number]["cards"][number], string>
) {
  return plan.lists.map((list) => ({
    ...list,
    cards: list.cards.map((card) => ({
      name: card.name,
      description: card.description,
      coverImage: covers?.get(card),
      checklists: card.checklists.map((group) => ({
        ...group,
        items: group.items.map((name) => ({ name, completed: false })),
      })),
    })),
  }));
}

@Injectable()
export class PlanningService {
  private readonly edits: PersonalEdits;
  private readonly creating = new Set<string>();

  constructor(
    private readonly db: PrismaService,
    private readonly boards: BoardsService
  ) {
    this.edits = new PersonalEdits(db);
  }

  async execute(
    ownerId: string,
    input: PlanningRequest,
    signal: AbortSignal,
    report: Progress
  ) {
    const { requestId, workspaceId } = input;
    const workspace = await this.db.workspace.findFirst({
      where: { id: workspaceId, ownerId },
      select: { id: true },
    });
    if (!workspace) {
      throw new NotFoundException();
    }
    if (input.action === "create") {
      return this.createBoard(ownerId, input, signal, report);
    }
    if (input.action !== "generate" && input.personal) {
      return this.edits.execute(ownerId, input, signal, report);
    }
    const where = { ownerId, requestId, workspaceId };
    if (input.action === "finish") {
      await this.db.planningRun.updateMany({
        where,
        data: { finished: true, decision: null, proposal: null },
      });
      return { type: "finished" };
    }
    if (input.action === "apply") {
      return this.apply(where, input, signal);
    }
    return withBudget(this.db, ownerId, async (budget) => {
      const planner = new Planner(budget, signal, report);
      signal.throwIfAborted();
      if (input.action === "generate") {
        return this.generate(ownerId, input, planner);
      }
      const run = await this.db.planningRun.findFirst({
        where: {
          ...where,
          revision: input.revision,
          finished: false,
          expiresAt: { gt: new Date() },
        },
      });
      if (!run) {
        throw conflict();
      }
      const board = await snapshot(this.db, run);
      const proposal = await planner.refine(input.instruction, board);
      const summary = review(board, proposal);
      signal.throwIfAborted();
      await this.update(this.db, run, { proposal: digest(proposal) });
      return { type: "proposal", summary, proposal };
    });
  }

  // The configured personal account needs no planning session or billing tables.
  private async createBoard(
    ownerId: string,
    input: Extract<PlanningRequest, { action: "create" }>,
    signal: AbortSignal,
    report: Progress
  ) {
    const access = availability(ownerId);
    const apiKey = planningKey();
    if (!(apiKey && access.enabled && access.direct)) {
      throw new ServiceUnavailableException("AI planning is disabled.");
    }
    if (this.creating.has(ownerId)) {
      throw new ConflictException(
        "A board is already being created. Retry shortly."
      );
    }
    const { workspaceId, requestId, prompt } = input;
    const id = boardRequestId({
      userId: ownerId,
      workspaceId,
      requestId: `ai:${requestId}`,
    });
    if (!id) {
      throw new BadRequestException("Missing board request ID.");
    }
    const saved = () =>
      this.db.board.findFirst({
        where: { id, userId: ownerId, workspaceId, workspace: { ownerId } },
        select: { shortLink: true },
      });
    const created = (shortLink: string | null) => ({
      session: this.edits.resume(ownerId, input),
      type: "created",
      boardKey: shortLink ?? id,
    });
    this.creating.add(ownerId);
    try {
      signal.throwIfAborted();
      const prior = await saved();
      if (prior) {
        return created(prior.shortLink);
      }
      report("understanding");
      const { output } = await planWithAgent(apiKey, prompt, input.answers, {
        signal,
        report,
      }).catch(() => {
        signal.throwIfAborted();
        throw new BadGatewayException(
          "The planner returned an invalid result or could not respond. Please retry."
        );
      });
      signal.throwIfAborted();
      if (output.result.kind === "questions") {
        return { type: "questions", questions: output.result.questions };
      }
      const { board: plan, backgroundSearch } = output.result;
      const photos = await findBoardPhotos(
        backgroundSearch,
        plan.lists.flatMap((list) => list.cards),
        signal,
        report
      );
      signal.throwIfAborted();
      report("saving");
      const result = await this.db.$transaction(async (tx) => {
        const workspace = await tx.workspace.findFirst({
          where: { id: workspaceId, ownerId },
          select: { id: true },
        });
        if (!workspace) {
          throw new NotFoundException();
        }
        const board = await this.boards.insertOrderedBoard(
          tx,
          {
            id,
            workspaceId,
            userId: ownerId,
            name: plan.name,
            backgroundImage: photos.backgroundImage,
            shortLink: randomShortLink(),
            backgroundColor: "#0C66E4",
            backgroundBrightness: "dark",
          },
          boardLists(plan, photos.covers)
        );
        const revision = digest(
          await snapshot(tx, {
            boardId: id,
            ownerId,
            workspaceId,
            revision: null,
          })
        );
        signal.throwIfAborted();
        return { shortLink: board.shortLink, revision };
      }, transaction);
      this.edits.start(ownerId, input, id, result.revision);
      await Promise.all(photos.selections.map(recordSelection));
      return created(result.shortLink);
    } finally {
      this.creating.delete(ownerId);
    }
  }

  private async update(
    tx: Prisma.TransactionClient,
    run: PlanningRun,
    data: Prisma.PlanningRunUpdateManyMutationInput
  ) {
    const updated = await tx.planningRun.updateMany({ where: key(run), data });
    if (updated.count !== 1) {
      throw conflict();
    }
  }

  private apply(
    where: { ownerId: string; requestId: string; workspaceId: string },
    input: Extract<PlanningRequest, { action: "apply" }>,
    signal: AbortSignal
  ) {
    return this.db.$transaction(async (tx) => {
      const run = await tx.planningRun.findFirst({
        where: { ...where, finished: false, expiresAt: { gt: new Date() } },
      });
      if (!run?.boardId) {
        throw conflict();
      }
      const applied = digest(input);
      if (run.applied === applied) {
        return ready(run);
      }
      if (
        run.revision !== input.revision ||
        run.proposal !== digest(input.proposal)
      ) {
        throw conflict();
      }
      const board = await snapshot(tx, run);
      await applyChanges(tx, run.boardId, board, input.proposal);
      const revision = digest(await snapshot(tx, { ...run, revision: null }));
      await this.update(tx, run, { revision, applied, proposal: null });
      signal.throwIfAborted();
      return ready({ ...run, revision });
    }, transaction);
  }

  private async generate(ownerId: string, input: Generate, planner: Planner) {
    const { signal, report } = planner;
    const { workspaceId, prompt, publicTopic, answers, requestId } = input;
    const fingerprint = digest({ workspaceId, prompt, publicTopic });
    const answersHash = digest(answers);
    const now = new Date();
    await this.db.planningRun.updateMany({
      where: { ownerId, expiresAt: { lte: now }, decision: { not: null } },
      data: { decision: null, finished: true },
    });
    const run = await this.db.planningRun.upsert({
      where: { ownerId_requestId: { ownerId, requestId } },
      create: {
        ownerId,
        requestId,
        workspaceId,
        fingerprint,
        expiresAt: new Date(Date.now() + lifetime),
      },
      update: {},
    });
    if (
      run.fingerprint !== fingerprint ||
      (run.answersHash && run.answersHash !== answersHash)
    ) {
      throw conflict();
    }
    if (run.boardId) {
      const saved = await this.db.board.findFirst({
        where: { id: run.boardId, userId: ownerId, workspaceId },
        select: { id: true },
      });
      if (!saved) {
        throw new NotFoundException();
      }
      return ready(run);
    }
    if (run.finished || run.expiresAt <= now) {
      throw conflict();
    }
    if (answers.length && !run.decision) {
      throw new BadRequestException("No questions pending.");
    }
    const decision = run.decision
      ? decisionSchema.parse(JSON.parse(run.decision))
      : await planner.understand(prompt, publicTopic);
    if (decision.questions.length && !answers.length) {
      await this.update(this.db, run, { decision: JSON.stringify(decision) });
      return { type: "questions", questions: decision.questions };
    }
    if (
      answers.length !== decision.questions.length ||
      answers.some((item, i) => item.index !== i)
    ) {
      throw new BadRequestException("Answer each question once.");
    }
    const context = {
      prompt,
      publicTopic,
      answers: answers.map(({ answer, index }) => ({
        question: decision.questions[index].question,
        answer,
      })),
    };
    const { plan, research } = await planner.generate(
      context,
      decision,
      publicTopic
    );
    const lists = boardLists(plan);
    signal.throwIfAborted();
    report("saving");
    return this.db.$transaction(async (tx) => {
      const workspace = await tx.workspace.findFirst({
        where: { id: workspaceId, ownerId },
        select: { id: true },
      });
      if (!workspace) {
        throw new NotFoundException();
      }
      const board = await this.boards.insertOrderedBoard(
        tx,
        {
          name: plan.name,
          workspaceId,
          userId: ownerId,
          shortLink: randomShortLink(),
          backgroundColor: "#0C66E4",
          backgroundBrightness: "dark",
        },
        lists,
        research
      );
      const boardId = board.id;
      const revision = digest(await snapshot(tx, { ...run, boardId }));
      const expiresAt = new Date(Date.now() + lifetime);
      await this.update(tx, run, {
        boardId,
        revision,
        expiresAt,
        answersHash,
        decision: null,
      });
      signal.throwIfAborted();
      return ready({ ...run, boardId, revision, expiresAt });
    }, transaction);
  }
}
