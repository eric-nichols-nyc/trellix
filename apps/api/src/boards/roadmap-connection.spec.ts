import { randomUUID } from "node:crypto";
import { ConflictException, ForbiddenException } from "@nestjs/common";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { PrismaService } from "../prisma/prisma.service";
import { BoardsService } from "./boards.service";
import { roadmapConnectionSchema, roadmapTrial } from "./roadmap-connection";

const workspaceId = randomUUID();
const owner = randomUUID();
function fixture() {
  return {
    workspaceId,
    name: "Personal plan",
    requestId: randomUUID(),
    sourceId: randomUUID(),
    filename: "Roadmap.md",
    revision: "a".repeat(64),
    focus: "1.1",
    lists: [
      {
        line: 2,
        number: "1",
        name: "Phase 1",
        cards: [
          {
            number: "1.1",
            line: 3,
            name: "1.1 — Test",
            description: "<safe>",
            checklists: [
              {
                name: "Tasks",
                line: 4,
                items: [
                  { line: 5, depth: 0, completed: false, name: "Parent" },
                  {
                    line: 6,
                    depth: 1,
                    parentLine: 5,
                    completed: true,
                    name: "Child",
                  },
                  {
                    line: 7,
                    depth: 2,
                    parentLine: 6,
                    completed: false,
                    name: "Deep",
                  },
                ],
              },
            ],
          },
        ],
      },
      {
        line: 9,
        number: null,
        name: "To Do Later",
        cards: [{ number: null, line: 10, name: "Later", checklists: [] }],
      },
    ],
  };
}

it("accepts only structured bounded connections with no paths or client-chosen record IDs", () => {
  const body = fixture();
  expect(roadmapConnectionSchema.parse(body)).toEqual(body);
  for (const extra of [
    { filename: "/tmp/roadmap.md" },
    { filename: "C:\\roadmap.md" },
    { revision: "stale" },
    { userId: owner },
    { sourceId: "test" },
    { handle: "private" },
    { boardId: randomUUID() },
  ]) {
    expect(
      roadmapConnectionSchema.safeParse({ ...body, ...extra }).success
    ).toBe(false);
  }
  const items = body.lists[0].cards[0].checklists[0].items;
  items[2].parentLine = 5;
  expect(roadmapConnectionSchema.safeParse(body).success).toBe(false);
  items[2].parentLine = 6;
  items[1].parentLine = 7;
  expect(roadmapConnectionSchema.safeParse(body).success).toBe(false);
});

it("keeps the trial off by default and in hosted environments", () => {
  try {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("VERCEL", undefined);
    vi.stubEnv("TRELLIX_LOCAL_ROADMAP_ORIGIN", "http://localhost:3005");
    vi.stubEnv("TRELLIX_ROADMAP_TRIAL", undefined);
    expect(roadmapTrial()).toBe(false);
    vi.stubEnv("TRELLIX_ROADMAP_TRIAL", "1");
    expect(roadmapTrial()).toBe(true);
    vi.stubEnv("VERCEL", "1");
    expect(roadmapTrial()).toBe(false);
  } finally {
    vi.unstubAllEnvs();
  }
});

const url = process.env.ROADMAP_TEST_DATABASE_URL;
describe.skipIf(!url)("connected board on disposable local PostgreSQL", () => {
  let db: PrismaService;
  let boards: BoardsService;
  beforeAll(async () => {
    if (
      !url ||
      new URL(url).hostname !== "localhost" ||
      new URL(url).pathname !== "/roadmap_test"
    ) {
      throw new Error("Expected local roadmap_test");
    }
    vi.stubEnv("DATABASE_URL", url);
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("TRELLIX_ROADMAP_TRIAL", "1");
    vi.stubEnv("TRELLIX_LOCAL_ROADMAP_ORIGIN", "http://localhost:3005");
    db = new PrismaService();
    boards = new BoardsService(db);
    await db.user.create({
      data: {
        id: owner,
        email: `${owner}@example.invalid`,
        workspaces: { create: { id: workspaceId, name: "Trial" } },
      },
    });
  });
  afterAll(async () => {
    if (db) {
      await db.user.deleteMany({ where: { id: owner } });
      await db.onModuleDestroy();
    }
    vi.unstubAllEnvs();
  });
  it("rejects the wrong owner", async () => {
    await expect(
      boards.connectRoadmap(randomUUID(), fixture())
    ).rejects.toThrow(ForbiddenException);
  });
  it("races confirmations, preserves ordering and retries only the original request", async () => {
    const input = fixture();
    const results = await Promise.all(
      [input, { ...input, requestId: randomUUID() }].map((body) =>
        boards.connectRoadmap(owner, body)
      )
    );
    expect(results[0].id).toBe(results[1].id);
    expect(results.filter((r) => r.existing)).toHaveLength(1);
    const saved = await boards.findOneForUser(results[0].id, owner);
    expect(saved).toMatchObject({
      name: input.name,
      roadmap: { filename: input.filename, revision: input.revision },
    });
    expect(saved.lists.map((l) => l.name)).toEqual(["Phase 1", "To Do Later"]);
    expect(saved.lists[0].cards[0]).toMatchObject({
      description: "&lt;safe&gt;",
      checklists: [
        {
          items: [
            { name: "Parent", completed: false, roadmap: { depth: 0 } },
            { name: "Child", completed: true, roadmap: { depth: 1 } },
            { name: "Deep", completed: false, roadmap: { depth: 2 } },
          ],
        },
      ],
    });
    const mappings = await db.roadmapMapping.findMany({
      where: { boardId: saved.id },
    });
    expect(mappings).toHaveLength(8);
    expect(mappings.filter((m) => m.deferred)).toHaveLength(2);
    expect(mappings.find((m) => m.depth === 2)?.parentLine).toBe(6);
    expect(await db.board.count({ where: { workspaceId } })).toBe(1);
  });
  it("rejects changed content with the same request ID and permits an identical distinct file", async () => {
    const body = fixture();
    const first = await boards.connectRoadmap(owner, body);
    expect(await boards.connectRoadmap(owner, body)).toEqual(first);
    expect((await boards.connectRoadmap(owner, fixture())).id).not.toBe(
      first.id
    );
    body.lists[0].cards[0].name = "Changed";
    await expect(boards.connectRoadmap(owner, body)).rejects.toThrow(
      ConflictException
    );
  });
  it("rolls back the complete tree if a child insert fails", async () => {
    const before = await db.board.count({ where: { workspaceId } });
    const input = fixture();
    input.lists[0].cards[0].checklists[0].items[0].name = "bad\0child";
    await expect(boards.connectRoadmap(owner, input)).rejects.toThrow();
    expect(await db.board.count({ where: { workspaceId } })).toBe(before);
    expect(
      await db.roadmapConnection.count({ where: { sourceId: input.sourceId } })
    ).toBe(0);
  });
});
