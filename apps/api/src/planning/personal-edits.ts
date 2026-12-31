import { ConflictException, ServiceUnavailableException } from "@nestjs/common";
import type { PrismaService } from "../prisma/prisma.service";
import { Planner } from "./planner";
import type { PlanningRequest, Progress } from "./planning.schema";
import { availability } from "./planning-budget";
import { applyChanges, digest, review, snapshot } from "./refinement";

type EditRequest = Extract<
  PlanningRequest,
  { action: "refine" | "apply" | "finish" }
>;
type Session = {
  boardId: string;
  expiresAt: Date;
  revision: string;
  proposal?: string;
  applied?: string;
  busy: boolean;
};

function key(
  ownerId: string,
  input: Pick<PlanningRequest, "requestId" | "workspaceId">
) {
  return JSON.stringify([ownerId, input.workspaceId, input.requestId]);
}

function metadata(session: Session) {
  return { expiresAt: session.expiresAt, revision: session.revision };
}

// The personal flow runs in one local API process. Keep only identifiers and
// digests for this short editing window. A restart leaves the board intact.
export class PersonalEdits {
  private readonly sessions = new Map<string, Session>();

  constructor(private readonly db: PrismaService) {}

  start(
    ownerId: string,
    input: PlanningRequest,
    boardId: string,
    revision: string
  ) {
    const id = key(ownerId, input);
    const lifetime = 30 * 60 * 1000;
    const session = {
      boardId,
      expiresAt: new Date(Date.now() + lifetime),
      revision,
      busy: false,
    };
    this.sessions.set(id, session);
    setTimeout(() => this.sessions.delete(id), lifetime).unref();
  }

  resume(ownerId: string, input: PlanningRequest) {
    const session = this.sessions.get(key(ownerId, input));
    return session && session.expiresAt > new Date()
      ? metadata(session)
      : undefined;
  }

  async execute(
    ownerId: string,
    input: EditRequest,
    signal: AbortSignal,
    report: Progress
  ) {
    const id = key(ownerId, input);
    if (input.action === "finish") {
      this.sessions.delete(id);
      return { type: "finished" };
    }
    const access = availability(ownerId);
    if (!(access.enabled && access.direct)) {
      throw new ServiceUnavailableException("AI editing is disabled.");
    }
    const session = this.sessions.get(id);
    if (!session || session.busy || session.expiresAt <= new Date()) {
      throw new ConflictException(
        "Board chat is unavailable. Your board is still saved."
      );
    }
    const { boardId, revision } = session;
    const scope = {
      ownerId,
      workspaceId: input.workspaceId,
      boardId,
      revision,
    };
    const ready = () => ({
      type: "ready",
      boardKey: boardId,
      ...metadata(session),
    });
    const check = () => {
      signal.throwIfAborted();
      if (
        this.sessions.get(id) !== session ||
        session.expiresAt <= new Date() ||
        input.revision !== revision
      ) {
        throw new ConflictException(
          "This edit is out of date. Your board is still saved."
        );
      }
    };
    session.busy = true;
    try {
      if (
        input.action === "apply" &&
        session.applied === digest([input.revision, input.proposal])
      ) {
        return ready();
      }
      check();
      if (input.action === "refine") {
        const board = await snapshot(this.db, scope);
        const planner = new Planner(
          { reserve: async () => () => Promise.resolve() },
          signal,
          report
        );
        const proposal = await planner.refine(input.instruction, board);
        const summary = review(board, proposal);
        check();
        session.proposal = digest(proposal);
        return { type: "proposal", summary, proposal };
      }
      if (session.proposal !== digest(input.proposal)) {
        throw new ConflictException(
          "Preview these changes before applying them."
        );
      }
      report("applying");
      const next = await this.db.$transaction(
        async (tx) => {
          const board = await snapshot(tx, scope);
          await applyChanges(tx, boardId, board, input.proposal);
          const updated = await snapshot(tx, { ...scope, revision: null });
          check();
          return digest(updated);
        },
        { isolationLevel: "Serializable", timeout: 30_000 }
      );
      session.revision = next;
      session.applied = digest([input.revision, input.proposal]);
      session.proposal = undefined;
      return ready();
    } finally {
      session.busy = false;
    }
  }
}
