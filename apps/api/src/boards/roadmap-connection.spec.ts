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
});
