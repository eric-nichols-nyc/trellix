import { randomUUID } from "node:crypto";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { BoardsService } from "../boards/boards.service";
import { PrismaService } from "../prisma/prisma.service";
import { type PlanningRequest, requestSchema } from "./planning.schema";
import { PlanningService } from "./planning.service";

const decision = { software: true, research: false, questions: [] };
const card = {
  name: "Save books",
  description: "Use <safe> text",
  checklists: [{ name: "Verify", items: ["Add a book", "Reload"] }],
};
const plan = {
  name: "Reading tracker",
  lists: [
    { name: "Build", cards: [card, { ...card, name: "Set goals" }] },
    { name: "Test", cards: [{ ...card, name: "Check keyboard navigation" }] },
  ],
};
const url = process.env.PLANNING_TEST_DATABASE_URL;
const owner = randomUUID(),
  workspaceId = randomUUID();
const generate = () => ({
  action: "generate" as const,
  requestId: randomUUID(),
  workspaceId,
  prompt: "Reading tracker with Next.js and tests",
  answers: [],
  publicTopic: "",
});
const http = vi.fn();
function replyBoard(
  board: typeof plan,
  backgroundSearch: string | null = "sunlit library shelves"
) {
  const lists = board.lists.map((list) => ({
    ...list,
    cards: list.cards.map((item) => ({ coverSearch: null, ...item })),
  }));
  reply({
    result: { kind: "plan", board: { ...board, lists }, backgroundSearch },
  });
}
function reply(value: unknown) {
  const response = {
    id: "resp_test",
    object: "response",
    status: "completed",
    usage: { input_tokens: 100, output_tokens: 60 },
    output: [
      {
        id: "msg_test",
        status: "completed",
        role: "assistant",
        type: "message",
        content: [{ type: "output_text", text: JSON.stringify(value) }],
      },
    ],
  };
  http.mockImplementationOnce((_url: string, options: RequestInit) => {
    if (!JSON.parse(String(options.body)).stream) {
      return Promise.resolve(Response.json(response));
    }
    const events = [
      { type: "response.output_text.delta", delta: JSON.stringify(value) },
      { type: "response.completed", response },
    ];
    return Promise.resolve(
      new Response(
        events.map((event) => `data: ${JSON.stringify(event)}\n\n`).join(""),
        { headers: { "Content-Type": "text/event-stream" } }
      )
    );
  });
}
describe.skipIf(!url)("planning on disposable local PostgreSQL", () => {
  let db: PrismaService;
  let service: PlanningService;
  let boards: BoardsService;
  beforeAll(async () => {
    if (
      !url ||
      new URL(url).hostname !== "127.0.0.1" ||
      new URL(url).pathname !== "/planning_test"
    ) {
      throw new Error("Expected local planning_test");
    }
    vi.stubEnv("DATABASE_URL", url);
    db = new PrismaService();
    boards = new BoardsService(db);
    service = new PlanningService(db, boards);
    await db.user.create({
      data: {
        id: owner,
        email: `${owner}@example.invalid`,
        workspaces: { create: { id: workspaceId, name: "Test" } },
      },
    });
  });
  beforeEach(() => {
    vi.stubGlobal("fetch", http);
    vi.stubEnv("OPEN_AI_KEY", "mock");
    vi.stubEnv("UNSPLASH_ACCESS_KEY", "");
    vi.stubEnv("PLANNING_UNMETERED_OWNER_ID", owner);
    vi.stubEnv("PLANNING_DAILY_CENTS", "0");
  });
  afterEach(() => {
    http.mockReset();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });
  afterAll(async () => {
    if (db) {
      await db.user.deleteMany({ where: { id: owner } });
      await db.onModuleDestroy();
    }
  });
  function run(body: PlanningRequest, signal = new AbortController().signal) {
    return service.execute(owner, body, signal, vi.fn());
  }
  const count = () => db.board.count({ where: { userId: owner } });
  async function create() {
    const body = generate();
    reply(decision);
    reply(plan);
    const saved = await run(body);
    if (!("revision" in saved && saved.boardKey && saved.revision)) {
      throw new Error("Board expected");
    }
    const board = await boards.findOneForUser(saved.boardKey, owner);
    return { body, board, revision: saved.revision };
  }
  const direct = () => ({
    action: "create" as const,
    workspaceId,
    requestId: randomUUID(),
    prompt: "Build a reading tracker",
  });

  it("creates an editable board with one model call and reopens it on retry", async () => {
    const before = await count();
    const body = direct();
    const groups = [
      { name: "Database", items: ["Store the title"] },
      { name: "Verification", items: ["Save a book", "Reload the library"] },
    ];
    replyBoard({
      ...plan,
      lists: [
        { name: "Build", cards: [{ ...card, checklists: groups }] },
        plan.lists[1],
      ],
    });
    const result = await run(body);
    if (!("boardKey" in result && result.boardKey)) {
      throw new Error("Expected a saved board");
    }
    const board = await boards.findOneForUser(result.boardKey, owner);
    expect(board.lists.map((list) => list.name)).toEqual(["Build", "Test"]);
    const savedCard = board.lists[0].cards[0];
    expect(
      savedCard.checklists.map((group) => ({
        name: group.name,
        items: group.items.map((item) => item.name),
      }))
    ).toEqual(groups);
    expect(savedCard.description).toBe("Use &lt;safe&gt; text");
    await boards.updateForUser(board.id, owner, { name: "My library" });
    expect(await run(body)).toEqual(result);
    expect((await boards.findOneForUser(result.boardKey, owner)).name).toBe(
      "My library"
    );
    expect(await count()).toBe(before + 1);
    expect(http).toHaveBeenCalledTimes(1);
  });

  it("pauses for a shopping category and saves only after the answer", async () => {
    const before = await count();
    const body = { ...direct(), prompt: "Give me a shopping list" };
    const question = "What are you shopping for?";
    const questions = [{ question, choices: ["Groceries", "Clothing"] }];
    reply({ result: { kind: "questions", questions } });
    expect(await run(body)).toEqual({ type: "questions", questions });
    expect(await count()).toBe(before);
    const answers = [{ question, answer: "School supplies" }];
    const followUp = requestSchema.parse({ ...body, answers });
    replyBoard({
      name: "School supplies",
      lists: [{ name: "Stationery", cards: [{ ...card, name: "Pens" }] }],
    });
    const saved = await run(followUp);
    if (!("boardKey" in saved && saved.boardKey)) {
      throw new Error("Expected a board after clarification");
    }
    expect((await boards.findOneForUser(saved.boardKey, owner)).name).toBe(
      "School supplies"
    );
    expect(await run(followUp)).toEqual(saved);
    expect(http).toHaveBeenCalledTimes(2);
    for (const [, options] of http.mock.calls) {
      expect(JSON.parse(options.body)).toMatchObject({ store: true });
    }
    expect(await count()).toBe(before + 1);
  });

  it("selects and credits one photo only after clarification, even on retry", async () => {
    vi.stubEnv("UNSPLASH_ACCESS_KEY", "mock-photo");
    const body = { ...direct(), prompt: "Help me read more" };
    const question = "Which books?";
    reply({
      result: {
        kind: "questions",
        questions: [{ question, choices: ["Novels", "Biographies"] }],
      },
    });
    await expect(run(body)).resolves.toMatchObject({ type: "questions" });
    expect(http).toHaveBeenCalledTimes(1);
    const answered = {
      ...body,
      answers: [{ question, answer: "Private book club novels" }],
    };
    const image = "https://images.unsplash.com/photo-101?ixid=sample";
    const download =
      "https://api.unsplash.com/photos/books/download?ixid=sample";
    replyBoard(plan);
    http
      .mockResolvedValueOnce(
        Response.json({
          results: [
            {
              id: "books",
              width: 1600,
              height: 900,
              urls: { regular: image },
              user: { name: "Photo Author", username: "photo_author" },
              links: { download_location: download },
            },
          ],
        })
      )
      .mockResolvedValueOnce(Response.json({}));
    const saved = await run(answered);
    if (!("boardKey" in saved && saved.boardKey)) {
      throw new Error("Expected a saved board");
    }
    const board = await boards.findOneForUser(saved.boardKey, owner);
    expect(board.backgroundImage).toBe(
      `${image}#unsplash=photo_author&name=Photo+Author`
    );
    expect(await run(answered)).toEqual(saved);
    expect(http).toHaveBeenCalledTimes(4);
    expect(String(http.mock.calls[2][0])).toBe(
      "https://api.unsplash.com/search/photos?query=sunlit+library+shelves&orientation=landscape&content_filter=high&per_page=3"
    );
    expect(String(http.mock.calls[3][0])).toBe(download);
  });

  it.each([
    null,
    "",
    "a",
    "x".repeat(61),
    "https://example.org",
    "a@example.org",
    "call 5551234567",
    "mars&per_page=50",
  ])("keeps the board and skips Unsplash for an unusable phrase (%s)", async (phrase) => {
    vi.stubEnv("UNSPLASH_ACCESS_KEY", "mock-photo");
    replyBoard(plan, phrase);
    const saved = await run(direct());
    if (!("boardKey" in saved && saved.boardKey)) {
      throw new Error("Expected a saved board");
    }
    expect(await boards.findOneForUser(saved.boardKey, owner)).toMatchObject({
      name: plan.name,
      backgroundImage: null,
      backgroundColor: "#0C66E4",
    });
    expect(http).toHaveBeenCalledTimes(1);
  });

  function replyWithCover() {
    reply({
      result: {
        kind: "plan",
        board: {
          name: "Paris",
          lists: [
            {
              name: "Saturday",
              cards: [{ ...card, name: "Walk", coverSearch: null }],
            },
            {
              name: "Sunday",
              cards: [
                { ...card, name: "Walk", coverSearch: "Paris Marais street" },
                { ...card, name: "Pack", coverSearch: "user@example.org" },
              ],
            },
          ],
        },
        backgroundSearch: null,
      },
    });
    http.mockResolvedValueOnce(
      Response.json({
        results: [
          {
            id: "walk",
            width: 1800,
            height: 1000,
            urls: {
              regular: "https://images.unsplash.com/photo-walk?ixid=abc",
            },
            user: { name: "Photo Author", username: "photo_author" },
            links: {
              download_location:
                "https://api.unsplash.com/photos/walk/download?ixid=abc",
            },
          },
        ],
      })
    );
  }

  it("saves the credited cover only on the selected card, tracks once and leaves a manual replacement alone on retry", async () => {
    vi.stubEnv("UNSPLASH_ACCESS_KEY", "mock-photo");
    const body = direct();
    replyWithCover();
    http.mockResolvedValueOnce(Response.json({}));
    const saved = await run(body);
    if (!("boardKey" in saved && saved.boardKey)) {
      throw new Error("Missing board");
    }
    const board = await boards.findOneForUser(saved.boardKey, owner);
    const [first, second, third] = board.lists.flatMap((list) => list.cards);
    expect(first.coverImage).toBeNull();
    expect(third.coverImage).toBeNull();
    expect(second).toMatchObject({
      coverColor: null,
      coverImage:
        "https://images.unsplash.com/photo-walk?ixid=abc#unsplash=photo_author&name=Photo+Author",
    });
    expect(
      new URL(String(http.mock.calls[1][0])).searchParams.get("query")
    ).toBe("paris marais street");
    expect(String(http.mock.calls[2][0])).toBe(
      "https://api.unsplash.com/photos/walk/download?ixid=abc"
    );
    await db.card.update({
      where: { id: second.id },
      data: { coverImage: null, coverColor: "#123456" },
    });
    expect(await run(body)).toEqual(saved);
    expect(
      (await boards.findOneForUser(board.id, owner)).lists[1].cards[0]
    ).toMatchObject({ coverColor: "#123456", coverImage: null });
    expect(http).toHaveBeenCalledTimes(3);
  });
  it("does not track a cover when the board transaction rolls back", async () => {
    vi.stubEnv("UNSPLASH_ACCESS_KEY", "mock-photo");
    const before = await count();
    const controller = new AbortController();
    replyWithCover();
    await expect(
      service.execute(owner, direct(), controller.signal, (step) => {
        if (step === "saving") {
          controller.abort();
        }
      })
    ).rejects.toThrow();
    expect(await count()).toBe(before);
    expect(http).toHaveBeenCalledTimes(2);
  });

  it("saves an editable blue board when Unsplash is unavailable", async () => {
    vi.stubEnv("UNSPLASH_ACCESS_KEY", "mock-photo");
    replyBoard(plan);
    http.mockResolvedValueOnce(new Response(null, { status: 503 }));
    const saved = await run(direct());
    if (!("boardKey" in saved && saved.boardKey)) {
      throw new Error("Expected a saved board");
    }
    expect(await boards.findOneForUser(saved.boardKey, owner)).toMatchObject({
      name: plan.name,
      backgroundImage: null,
      backgroundColor: "#0C66E4",
    });
    expect(http).toHaveBeenCalledTimes(2);
  });

  it("rejects a second question round and leaves no board", async () => {
    const before = await count();
    const question = "What is your goal?";
    const body = {
      ...direct(),
      prompt: "I need a workout",
      answers: [{ question, answer: "Strength" }],
    };
    reply({
      result: {
        kind: "questions",
        questions: [{ question, choices: ["Strength", "Mobility"] }],
      },
    });
    await expect(run(body)).rejects.toThrow("invalid");
    expect(await count()).toBe(before);
  });

  it("rejects unconfigured accounts and foreign workspaces before calling OpenAI", async () => {
    const body = direct();
    await expect(
      service.execute(randomUUID(), body, new AbortController().signal, vi.fn())
    ).rejects.toThrow();
    vi.stubEnv("PLANNING_UNMETERED_OWNER_ID", "");
    vi.stubEnv("PLANNING_DAILY_CENTS", "100");
    await expect(run(body)).rejects.toThrow("disabled");
    vi.stubEnv("PLANNING_UNMETERED_OWNER_ID", owner);
    vi.stubEnv("OPEN_AI_KEY", "");
    vi.stubEnv("OPENAI_API_KEY", "");
    await expect(run(body)).rejects.toThrow("disabled");
    expect(http).not.toHaveBeenCalled();
  });

  it("creates nothing on malformed output or cancellation while saving", async () => {
    const before = await count();
    const body = direct();
    replyBoard({ ...plan, lists: [] });
    await expect(run(body)).rejects.toThrow("invalid");
    const controller = new AbortController();
    replyBoard(plan);
    await expect(
      service.execute(owner, body, controller.signal, (step) => {
        if (step === "saving") {
          controller.abort();
        }
      })
    ).rejects.toThrow();
    expect(await count()).toBe(before);
    replyBoard(plan);
    await expect(run(body)).resolves.toMatchObject({ type: "created" });
    expect(await count()).toBe(before + 1);
  });

  it("persists ordered, editable content once and rejects changed retries", async () => {
    const before = await count();
    const { board, body } = await create();
    expect(board.backgroundColor).toEqual("#0C66E4");
    expect(board.lists.map((l) => l.name)).toEqual(["Build", "Test"]);
    expect(board.lists[0].cards.map((c) => c.name)).toEqual([
      "Save books",
      "Set goals",
    ]);
    expect(
      board.lists[1].cards[0].checklists[0].items.map((i) => i.name)
    ).toEqual(["Add a book", "Reload"]);
    expect(board.lists[0].cards[0].description).toBe("Use &lt;safe&gt; text");
    await expect(run(body)).resolves.toMatchObject({ boardKey: board.id });
    await expect(run({ ...body, prompt: "different" })).rejects.toThrow();
    expect(await count()).toBe(before + 1);
    expect(http).toHaveBeenCalledTimes(2);
  });
  it("asks once and validates ordered answers before resuming", async () => {
    const body = generate();
    reply({
      ...decision,
      questions: [{ question: "Stack?", choices: ["React", "Vue"] }],
    });
    await expect(run(body)).resolves.toHaveProperty("questions");
    await expect(run(body)).resolves.toHaveProperty("questions");
    await expect(
      run({ ...body, answers: [{ index: 1, answer: "Vue" }] })
    ).rejects.toThrow();
    reply(plan);
    await expect(
      run({ ...body, answers: [{ index: 0, answer: "Vue" }] })
    ).resolves.toHaveProperty("boardKey");
    expect(http).toHaveBeenCalledTimes(2);
  });
  it("blocks foreign owners, insufficient budgets and bad output before saving", async () => {
    const before = await count();
    await expect(
      service.execute(
        randomUUID(),
        generate(),
        new AbortController().signal,
        vi.fn()
      )
    ).rejects.toThrow();
    vi.stubEnv("PLANNING_UNMETERED_OWNER_ID", "");
    vi.stubEnv("PLANNING_DAILY_CENTS", "1");
    await expect(run(generate())).rejects.toThrow("budget");
    expect(http).not.toHaveBeenCalled();
    vi.stubEnv("PLANNING_DAILY_CENTS", "100");
    reply(decision);
    reply({ lists: [] });
    await expect(run(generate())).rejects.toThrow();
    expect(await count()).toBe(before);
  });
  it("rolls back a cancellation during persistence and supports retry after a timeout", async () => {
    const before = await count();
    const controller = new AbortController();
    const body = generate();
    reply(decision);
    reply(plan);
    await expect(
      service.execute(owner, body, controller.signal, (step) => {
        if (step === "saving") {
          controller.abort();
        }
      })
    ).rejects.toThrow();
    expect(await count()).toBe(before);
    await expect(
      run(body, AbortSignal.abort(new DOMException("Timeout", "TimeoutError")))
    ).rejects.toThrow("Timeout");
    reply(decision);
    reply(plan);
    await expect(run(body)).resolves.toHaveProperty("boardKey");
  });
  it("binds approved edits to one board and revision and retains the board on Finish", async () => {
    const { board, body, revision } = await create();
    const { board: other } = await create();
    const base = { requestId: body.requestId, workspaceId };
    const refine = {
      ...base,
      action: "refine" as const,
      instruction: "Rename this card",
      revision,
    };
    const rename = (id: string) => ({
      changes: [{ kind: "rename" as const, id, name: "Library" }],
    });
    reply(rename(other.lists[0].cards[0].id));
    await expect(run(refine)).rejects.toThrow();
    const proposal = rename(board.lists[0].cards[0].id);
    reply(proposal);
    await run(refine);
    const apply = { ...base, action: "apply" as const, proposal, revision };
    await expect(
      run({ ...apply, proposal: rename(board.lists[0].cards[1].id) })
    ).rejects.toThrow();
    const saved = await run(apply);
    expect(await run(apply)).toEqual(saved);
    const updated = await boards.findOneForUser(board.id, owner);
    expect(updated.lists[0].cards.map((c) => c.name)).toEqual([
      "Library",
      "Set goals",
    ]);
    await run({ ...base, action: "finish" });
    await expect(run(apply)).rejects.toThrow();
    expect(await boards.findOneForUser(board.id, owner)).toEqual(updated);
  });
  it("streams the personal plan, then previews and applies edits once without planning tables", async () => {
    const body = direct();
    replyBoard({
      ...plan,
      lists: [
        {
          name: "Saturday",
          cards: [{ ...card, name: "Trocadéro", checklists: [] }],
        },
      ],
    });
    const report = vi.fn();
    const saved = await service.execute(
      owner,
      body,
      new AbortController().signal,
      report
    );
    if (!("session" in saved && saved.session)) {
      throw new Error("Missing chat");
    }
    expect(report.mock.calls.map(([step]) => step)).toEqual([
      "understanding",
      "organizing",
      "checking",
      "saving",
    ]);
    const board = await boards.findOneForUser(saved.boardKey, owner);
    const base = {
      personal: true as const,
      workspaceId,
      requestId: body.requestId,
    };
    const revision = saved.session.revision;
    const refine = {
      ...base,
      action: "refine" as const,
      instruction: "Rename the board and update the first card",
      revision,
    };
    await expect(run({ ...refine, requestId: randomUUID() })).rejects.toThrow();
    await expect(
      service.execute(
        randomUUID(),
        refine,
        new AbortController().signal,
        vi.fn()
      )
    ).rejects.toThrow();
    expect(http).toHaveBeenCalledTimes(1);
    const proposal = {
      changes: [
        { kind: "renameBoard" as const, name: "Paris for four" },
        {
          kind: "describeCard" as const,
          cardId: board.lists[0].cards[0].id,
          description: "A <family> viewpoint",
        },
      ],
    };
    reply(proposal);
    await expect(run(requestSchema.parse(refine))).resolves.toMatchObject({
      type: "proposal",
      proposal,
    });
    expect((await boards.findOneForUser(saved.boardKey, owner)).name).toBe(
      plan.name
    );
    const apply = { ...base, action: "apply" as const, revision, proposal };
    await expect(
      run({
        ...apply,
        proposal: { changes: [{ kind: "renameBoard", name: "Wrong" }] },
      })
    ).rejects.toThrow();
    const edited = await run(requestSchema.parse(apply));
    expect(await run(apply)).toEqual(edited);
    if (!("revision" in edited && edited.revision)) {
      throw new Error("Missing revision");
    }
    const updated = await boards.findOneForUser(saved.boardKey, owner);
    expect(updated.name).toBe("Paris for four");
    expect(updated.lists[0].cards[0].description).toBe(
      "A &lt;family&gt; viewpoint"
    );
    expect(edited.revision).not.toBe(revision);
    await expect(run(refine)).rejects.toThrow();
    reply({ changes: [{ kind: "renameBoard", name: "Paris weekend" }] });
    await run({ ...refine, revision: edited.revision });
    await run({ ...base, action: "finish" });
    await expect(
      run({ ...refine, revision: edited.revision })
    ).rejects.toThrow();
    expect(await boards.findOneForUser(saved.boardKey, owner)).toEqual(updated);
  });

  it("rejects cross-board targets and stale edits in personal chat", async () => {
    const body = direct();
    replyBoard(plan);
    const saved = await run(body);
    if (!("session" in saved && saved.session)) {
      throw new Error("Missing chat");
    }
    const board = await boards.findOneForUser(saved.boardKey, owner);
    const base = {
      personal: true as const,
      workspaceId,
      requestId: body.requestId,
      revision: saved.session.revision,
    };
    const refine = {
      ...base,
      action: "refine" as const,
      instruction: "Rename the first card",
    };
    reply({ changes: [{ kind: "rename", id: randomUUID(), name: "Outside" }] });
    await expect(run(refine)).rejects.toThrow();
    const id = board.lists[0].cards[0].id;
    const proposal = {
      changes: [{ kind: "rename" as const, id, name: "Inside" }],
    };
    reply(proposal);
    await run(refine);
    await db.card.update({ where: { id }, data: { name: "Manual" } });
    await expect(run({ ...base, action: "apply", proposal })).rejects.toThrow(
      "changed"
    );
    expect(
      (await boards.findOneForUser(board.id, owner)).lists[0].cards[0].name
    ).toBe("Manual");
  });

  it("preserves manual edits made after preview", async () => {
    const { board, body, revision } = await create();
    const base = { requestId: body.requestId, workspaceId, revision };
    const id = board.lists[0].cards[0].id;
    const proposal = { changes: [{ kind: "archive" as const, id }] };
    reply(proposal);
    await run({ ...base, action: "refine", instruction: "Archive this" });
    await db.card.update({ where: { id }, data: { name: "Manual edit" } });
    await expect(run({ ...base, action: "apply", proposal })).rejects.toThrow(
      "changed"
    );
    expect(
      (await boards.findOneForUser(board.id, owner)).lists[0].cards[0].name
    ).toBe("Manual edit");
  });
});
