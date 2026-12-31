import { randomUUID } from "node:crypto";
import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { CardsService } from "../cards/cards.service";
import { CheckItemsService } from "../checklists/check-items.service";
import { ChecklistsService } from "../checklists/checklists.service";
import { CommentsService } from "../comments/comments.service";
import { ListsService } from "../lists/lists.service";
import { PrismaService } from "../prisma/prisma.service";
import { CloudinaryService } from "../uploads/cloudinary.service";
import { UsersService } from "../users/users.service";
import { WorkspacesService } from "../workspaces/workspaces.service";
import { BoardsService } from "./boards.service";
import {
  roadmapConnectionSchema,
  roadmapSyncSchema,
  roadmapTrial,
  type SyncInput,
} from "./roadmap-connection";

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

it("only accepts a bounded sync snapshot without owner, path or record overrides", () => {
  const { filename, lists, revision } = fixture();
  const input = {
    filename,
    lists,
    revision,
    baseRevision: revision,
    baseSyncedAt: null,
  };
  expect(roadmapSyncSchema.parse(input)).toEqual(input);
  for (const extra of [
    { userId: owner },
    { filename: "/tmp/private.md" },
    { boardId: randomUUID() },
    { baseRevision: "bad" },
    { baseSyncedAt: "bad" },
  ]) {
    expect(roadmapSyncSchema.safeParse({ ...input, ...extra }).success).toBe(
      false
    );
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
    expect(saved.lists[0]).toMatchObject({ roadmap: { deferred: false } });
    expect(saved.lists[1]).toMatchObject({ roadmap: { deferred: true } });
    expect(saved.lists[0].cards[0]).toMatchObject({
      roadmap: { number: "1.1" },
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

  async function connected() {
    const saved = await boards.connectRoadmap(owner, fixture());
    const board = await boards.findOneForUser(saved.id, owner);
    const [list, deferred] = board.lists;
    const [card] = list.cards;
    const [group] = card.checklists;
    const [item] = group.items;
    const cards = new CardsService(
      db,
      new CloudinaryService(new ConfigService())
    );
    return { board, list, deferred, card, group, item, cards };
  }

  it("rejects list and card mutations including alternate keys and both order destinations", async () => {
    const { board, list, deferred, card, cards } = await connected();
    const lists = new ListsService(db);
    const changed = { name: "Changed", pos: 4, closed: true };
    const later = deferred.cards[0];
    const rejected = [
      lists.createForUser(board.id, owner, changed),
      lists.updateForUser(list.id, owner, changed),
      lists.removeForUser(deferred.id, owner),
      cards.createForUser(list.id, owner, {
        name: "Extra",
        checklists: [{ name: "Extra", pos: 1, items: [] }],
      }),
      cards.updateForUser(card.shortLink ?? card.id, owner, {
        completed: true,
      }),
      cards.updateForUser(card.id, owner, {
        ...changed,
        coverColor: "#999999",
        description: "Edited",
      }),
      cards.updateForUser(card.id, owner, { listId: deferred.id }),
      cards.removeForUser(later.id, owner),
      cards.setListCardOrderForUser(list.id, owner, [card.id]),
      cards.setListCardOrderForUser(deferred.id, owner, [card.id, later.id], {
        listId: list.id,
        cardIds: [],
      }),
    ];
    await Promise.all(
      rejected.map((edit) => expect(edit).rejects.toThrow(NotFoundException))
    );
    expect(await boards.findOneForUser(board.id, owner)).toEqual(board);
  });

  it("protects nested checklists, items and parent cascades", async () => {
    const { board, card, group, item } = await connected();
    const groups = new ChecklistsService(db);
    const items = new CheckItemsService(db);
    const changed = { name: "Changed", pos: 3, completed: true };
    const rejected = [
      groups.createForUser(card.id, owner, changed),
      groups.updateForUser(group.id, owner, changed),
      groups.removeForUser(group.id, owner),
      items.createForUser(group.id, owner, changed),
      items.updateForUser(item.id, owner, changed),
      items.removeForUser(item.id, owner),
      boards.updateForUser(board.id, owner, { closed: true, name: "Blocked" }),
      boards.removeForUser(board.id, owner),
    ];
    await Promise.all(
      rejected.map((edit) => expect(edit).rejects.toThrow(NotFoundException))
    );
    await expect(
      new WorkspacesService(db).remove(workspaceId, owner)
    ).rejects.toThrow(ConflictException);
    await expect(new UsersService(db).deleteAccount(owner)).rejects.toThrow(
      ConflictException
    );
    expect(await boards.findOneForUser(board.id, owner)).toEqual(board);
  });

  it("keeps hosted connections protected and permits only owner metadata", async () => {
    const { board, card, cards } = await connected();
    const comments = new CommentsService(db);
    const other = randomUUID();
    vi.stubEnv("VERCEL", "1");
    vi.stubEnv("TRELLIX_ROADMAP_TRIAL", undefined);
    try {
      expect(roadmapTrial()).toBe(false);
      expect(await boards.findOneForUser(board.id, owner)).toMatchObject({
        roadmap: { filename: "Roadmap.md" },
      });
      expect(await cards.findOneForUser(card.id, owner)).toMatchObject({
        board: { roadmap: { filename: "Roadmap.md" } },
      });
      await expect(
        cards.updateForUser(card.id, owner, { name: "Blocked" })
      ).rejects.toThrow(NotFoundException);
      await expect(
        cards.updateForUser(card.id, other, { coverColor: "#123456" })
      ).rejects.toThrow(NotFoundException);
      await expect(
        comments.createForUser(card.id, other, { text: "Bad" })
      ).rejects.toThrow(NotFoundException);
      await boards.updateForUser(board.id, owner, {
        name: "My board",
        backgroundColor: "#123456",
      });
      await cards.updateForUser(card.id, owner, { coverColor: "#654321" });
      await comments.createForUser(card.id, owner, { text: "Owner note" });
      await cards.addAttachmentLinkForUser(
        card.id,
        owner,
        "https://example.invalid/info",
        "Notes"
      );
      expect(await cards.findOneForUser(card.id, owner)).toMatchObject({
        board: { name: "My board", backgroundColor: "#123456" },
        name: card.name,
        coverColor: "#654321",
        comments: [{ text: "Owner note" }],
        attachments: [{ name: "Notes" }],
      });
    } finally {
      vi.stubEnv("VERCEL", undefined);
      vi.stubEnv("TRELLIX_ROADMAP_TRIAL", "1");
    }
  });
  function change(): SyncInput {
    const { filename, revision, lists, focus } = fixture();
    return {
      filename,
      baseRevision: revision,
      baseSyncedAt: null,
      revision: "b".repeat(64),
      lists,
      focus,
    };
  }

  it("syncs the same records, repeated wording under different parents and new phases without losing owner data", async () => {
    const { board, card, cards, group, item } = await connected();
    const prior = await db.roadmapMapping.findMany({
      where: { boardId: board.id },
    });
    await boards.updateForUser(board.id, owner, {
      name: "Custom",
      backgroundColor: "#123456",
    });
    await cards.updateForUser(card.id, owner, { coverColor: "#abcdef" });
    await new CommentsService(db).createForUser(card.id, owner, {
      text: "Keep me",
    });
    await cards.addAttachmentLinkForUser(
      card.id,
      owner,
      "https://example.invalid/notes",
      "Notes"
    );
    const input = change();
    const feature = input.lists[0].cards[0];
    feature.name = "1.1 — Rename";
    feature.description = "<em>plain</em>";
    const tasks = feature.checklists[0].items;
    tasks[0].name = "Parent revised";
    tasks[0].completed = true;
    tasks.push(
      { line: 8, name: "Second", completed: false, depth: 0 },
      { line: 9, name: "Child", completed: false, depth: 1, parentLine: 8 }
    );
    input.lists.splice(1, 0, {
      number: "2",
      name: "Phase 2",
      line: 10,
      cards: [
        {
          line: 11,
          number: "2.1",
          name: "2.1 — New",
          checklists: [{ name: "Checks", line: 12, items: [] }],
        },
      ],
    });
    input.focus = "2.1";
    const result = await boards.syncRoadmap(board.id, owner, input);
    expect(result).toMatchObject({ added: 5, focusChanged: true });
    const read = () => boards.findOneForUser(board.id, owner);
    const saved = await read();
    expect(saved).toMatchObject({
      name: "Custom",
      backgroundColor: "#123456",
      roadmap: {
        revision: input.revision,
        focus: "2.1",
        syncedAt: result.syncedAt,
      },
    });
    expect(saved.lists.map((l) => l.name)).toEqual([
      "Phase 1",
      "Phase 2",
      "To Do Later",
    ]);
    expect(saved.lists[1].cards[0].shortLink).toBeTruthy();
    expect(await cards.findOneForUser(card.id, owner)).toMatchObject({
      name: feature.name,
      description: "&lt;em&gt;plain&lt;/em&gt;",
      shortLink: card.shortLink,
      coverColor: "#abcdef",
      comments: [{ text: "Keep me" }],
      attachments: [{ name: "Notes" }],
    });
    const savedGroup = saved.lists[0].cards[0].checklists[0];
    expect(savedGroup.id).toBe(group.id);
    expect(savedGroup.items[0]).toMatchObject({
      id: item.id,
      name: "Parent revised",
      completed: true,
    });
    const child = savedGroup.items[4];
    expect(child.completed).toBe(false);
    const sync = async (revision: string) => {
      input.baseRevision = input.revision;
      input.baseSyncedAt = result.syncedAt.toISOString();
      input.revision = revision.repeat(64);
      const next = await boards.syncRoadmap(board.id, owner, input);
      result.syncedAt = next.syncedAt;
      return next;
    };
    expect(await sync("b")).toMatchObject({
      added: 0,
      updated: 0,
      focusChanged: false,
    });
    expect((await read()).lists).toEqual(saved.lists);
    for (const [digest, completed] of [
      ["c", true],
      ["d", false],
    ] as const) {
      tasks[4].completed = completed;
      expect(await sync(digest)).toMatchObject({ added: 0, updated: 1 });
      const items = (await read()).lists[0].cards[0].checklists[0].items;
      expect(items[1].completed).toBe(true);
      expect(items[4]).toMatchObject({ id: child.id, completed });
    }
    const after = await db.roadmapMapping.findMany({
      where: { boardId: board.id },
    });
    expect(after).toHaveLength(prior.length + 5);
    expect(after).toEqual(expect.arrayContaining(prior));
  });

  it("tracks shifted lines by matched parent and rejects reparenting or ambiguous renames", async () => {
    const { board, group } = await connected();
    const input = change();
    const tasks = input.lists[0].cards[0].checklists[0].items;
    for (const task of tasks) {
      task.line += 4;
      if (task.parentLine) {
        task.parentLine += 4;
      }
    }
    tasks.unshift({ line: 5, depth: 0, name: "First", completed: false });
    const { syncedAt } = await boards.syncRoadmap(board.id, owner, input);
    const after = await boards.findOneForUser(board.id, owner);
    const items = after.lists[0].cards[0].checklists[0].items;
    expect(items.slice(1).map((row) => row.id)).toEqual(
      group.items.map((row) => row.id)
    );
    const child = await db.roadmapMapping.findUniqueOrThrow({
      where: { itemId: items[2].id },
    });
    expect(child).toMatchObject({ line: 10, parentLine: 9, depth: 1 });
    input.baseRevision = input.revision;
    input.baseSyncedAt = syncedAt.toISOString();
    input.revision = "c".repeat(64);
    tasks[1].name = "Parent one";
    tasks.push({ line: 12, depth: 0, name: "Parent two", completed: false });
    await expect(boards.syncRoadmap(board.id, owner, input)).rejects.toThrow(
      "Parent"
    );
    tasks.pop();
    tasks[1].name = "Parent";
    tasks[2].depth = 0;
    tasks[2].parentLine = undefined;
    tasks[3].depth = 1;
    await expect(boards.syncRoadmap(board.id, owner, input)).rejects.toThrow(
      "Child"
    );
    expect(await boards.findOneForUser(board.id, owner)).toEqual(after);
  });

  it("rejects uncertain or unauthorized revisions without partial updates", async () => {
    const { board } = await connected();
    const sync = (body: SyncInput) => boards.syncRoadmap(board.id, owner, body);
    await expect(
      boards.syncRoadmap(board.id, randomUUID(), change())
    ).rejects.toThrow(NotFoundException);
    await expect(sync({ ...change(), filename: "Other.md" })).rejects.toThrow(
      "original"
    );
    await expect(sync({ ...change(), focus: "9.9" })).rejects.toThrow("9.9");
    const input = change();
    const phase = input.lists[0];
    phase.name = "New phase name";
    const tasks = phase.cards[0].checklists[0].items;
    tasks.push({ ...tasks[0], line: 8 });
    await expect(sync(input)).rejects.toThrow("Duplicate “Parent");
    tasks.pop();
    tasks[2].name = "Unrelated work";
    await expect(sync(input)).rejects.toThrow("Deep");
    tasks.pop();
    await expect(sync(input)).rejects.toThrow("Deep");
    phase.cards.push({ ...phase.cards[0] });
    await expect(sync(input)).rejects.toThrow("Duplicate “1.1");
    phase.cards = [];
    await expect(sync(input)).rejects.toThrow("1.1");
    expect(await boards.findOneForUser(board.id, owner)).toEqual(board);
  });

  it("rolls back a late write failure including revision and timestamp, then retries", async () => {
    const { board } = await connected();
    const input = change();
    input.lists[0].cards[0].name = "Rename";
    const items = input.lists[0].cards[0].checklists[0].items;
    items.push({ name: "bad\0child", line: 8, depth: 0, completed: false });
    await expect(boards.syncRoadmap(board.id, owner, input)).rejects.toThrow();
    expect(await boards.findOneForUser(board.id, owner)).toEqual(board);
    items[3].name = "Added";
    expect(await boards.syncRoadmap(board.id, owner, input)).toMatchObject({
      added: 1,
      updated: 1,
    });
  });

  it("commits just one concurrent edit and blocks stale retries", async () => {
    const { board } = await connected();
    const first = change();
    const second = change();
    second.revision = "c".repeat(64);
    first.lists[0].name = "First";
    second.lists[0].name = "Second";
    const sync = (input: SyncInput) =>
      boards.syncRoadmap(board.id, owner, input);
    const results = await Promise.allSettled([sync(first), sync(second)]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const winner = results[0].status === "fulfilled" ? first : second;
    const saved = await boards.findOneForUser(board.id, owner);
    expect(saved.lists[0].name).toBe(winner.lists[0].name);
    expect(saved.roadmap?.revision).toBe(winner.revision);
    await expect(sync(first)).rejects.toThrow("Reload");
  });
});
