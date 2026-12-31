import { createHash } from "node:crypto";
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from "@nestjs/common";
import type { PlanningRun, Prisma } from "../../generated/prisma/client";
import type { Plan } from "../agents/board-planner/schema";
import { randomShortLink } from "../common/short-link";
import type { Changes } from "./planning.schema";

export function digest(value: unknown) {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex");
}

export async function snapshot(
  tx: Prisma.TransactionClient,
  run: Pick<PlanningRun, "ownerId" | "workspaceId" | "boardId" | "revision">
) {
  if (!run.boardId) {
    throw new NotFoundException();
  }
  const orderBy = [{ pos: "asc" }, { id: "asc" }] as const;
  const board = await tx.board.findFirst({
    where: {
      id: run.boardId,
      userId: run.ownerId,
      workspaceId: run.workspaceId,
      closed: false,
      workspace: { ownerId: run.ownerId },
    },
    select: {
      name: true,
      lists: {
        where: { closed: false },
        orderBy: [...orderBy],
        select: {
          id: true,
          name: true,
          pos: true,
          cards: {
            where: { closed: false, boardId: run.boardId },
            orderBy: [...orderBy],
            select: {
              id: true,
              name: true,
              pos: true,
              completed: true,
              description: true,
              checklists: {
                orderBy: [...orderBy],
                select: {
                  id: true,
                  name: true,
                  items: {
                    orderBy: [...orderBy],
                    select: { id: true, name: true, completed: true },
                  },
                },
              },
            },
          },
        },
      },
    },
  });
  if (!board) {
    throw new NotFoundException();
  }
  if (run.revision && digest(board) !== run.revision) {
    throw new ConflictException(
      "The board has changed. Finish planning and continue on the board."
    );
  }
  return board;
}
type Snapshot = Awaited<ReturnType<typeof snapshot>>;

function required<T>(value: T | undefined) {
  if (!value) {
    throw new BadRequestException(
      "The proposed edit has an unknown or ambiguous target."
    );
  }
  return value;
}

type Edit = Changes["changes"][number];

function targetId(edit: Exclude<Edit, { kind: "addList" | "renameBoard" }>) {
  if ("id" in edit) {
    return edit.id;
  }
  return "cardId" in edit ? edit.cardId : edit.listId;
}

function describe(
  c: Exclude<Edit, { kind: "addList" | "renameBoard" }>,
  board: Snapshot
) {
  const id = targetId(c);
  const parent = board.lists.find((list) =>
    list.cards.some((item) => item.id === id)
  );
  const card = parent?.cards.find((item) => item.id === id);
  const destination =
    "listId" in c
      ? required(board.lists.find((l) => l.id === c.listId)).name
      : undefined;
  switch (c.kind) {
    case "describeCard":
      return `Update “${required(card).name}” to say “${c.description}”`;
    case "addCard":
      return `Add “${c.card.name}” to “${destination}”`;
    case "move":
      return `Move “${required(card).name}” to “${destination}”`;
    case "addChecklist":
      return `Add “${c.checklist.name}” to “${required(card).name}” with ${c.checklist.items.length} tasks`;
    default: {
      const element = required(card ?? board.lists.find((l) => l.id === id));
      const label = card
        ? `card “${element.name}” in “${parent?.name}”`
        : `list “${element.name}”`;
      if (c.kind === "archive") {
        return `Archive ${label}${card ? "" : " and its cards"}`;
      }
      return `Rename ${label} to “${c.name}”`;
    }
  }
}

export function review(board: Snapshot, { changes }: Changes) {
  const lists = board.lists;

  const archived = new Set(
    changes.flatMap((c) => (c.kind === "archive" ? [c.id] : []))
  );
  if (changes.filter((c) => c.kind === "renameBoard").length > 1) {
    throw new BadRequestException("Choose one board title.");
  }
  const used = new Set<string>();
  return changes.map((c) => {
    if (c.kind === "renameBoard") {
      return `Rename the board to “${c.name}”`;
    }
    if (c.kind === "addList") {
      return `Add list “${c.list.name}” with ${c.list.cards.map((card) => card.name).join(", ")}`;
    }
    const id = targetId(c);
    const parent = lists.find((l) => l.cards.some((card) => card.id === id));
    const key = c.kind + id;
    if (
      (parent && archived.has(parent.id)) ||
      (c.kind !== "archive" && archived.has(id)) ||
      ("listId" in c && archived.has(c.listId)) ||
      used.has(key)
    ) {
      throw new BadRequestException(
        "Conflicting edits. Try one change at a time."
      );
    }
    if (c.kind !== "addCard" && c.kind !== "addChecklist") {
      used.add(key);
    }
    return describe(c, board);
  });
}

type Card = Plan["lists"][number]["cards"][number];
function checklistData(group: Card["checklists"][number], index: number) {
  return {
    name: group.name,
    pos: (index + 1) * 1000,
    items: {
      create: group.items.map((name, i) => ({ name, pos: (i + 1) * 1000 })),
    },
  };
}
function plainDescription(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}
function addCard(
  tx: Prisma.TransactionClient,
  card: Card,
  location: { boardId: string; listId: string; pos: number }
) {
  return tx.card.create({
    data: {
      ...location,
      name: card.name,
      shortLink: randomShortLink(),
      description: plainDescription(card.description),
      checklists: { create: card.checklists.map(checklistData) },
    },
  });
}

export async function applyChanges(
  tx: Prisma.TransactionClient,
  boardId: string,
  board: Snapshot,
  proposal: Changes
) {
  review(board, proposal);
  const cards = board.lists.flatMap((l) => l.cards);
  const positions = new Map(
    board.lists.map((l) => [l.id, l.cards.at(-1)?.pos ?? 0])
  );
  let listPos = board.lists.at(-1)?.pos ?? 0;
  for (const c of proposal.changes) {
    if (c.kind === "renameBoard") {
      await tx.board.update({ where: { id: boardId }, data: { name: c.name } });
    } else if (c.kind === "describeCard") {
      await tx.card.update({
        where: { id: c.cardId, boardId },
        data: { description: plainDescription(c.description) },
      });
    } else if (c.kind === "addList") {
      listPos += 1000;
      await addList(tx, boardId, c.list, listPos);
    } else if (c.kind === "addChecklist") {
      await appendChecklist(tx, c.cardId, c.checklist);
    } else if (c.kind === "move" || c.kind === "addCard") {
      await placeCard(tx, boardId, c, positions);
    } else {
      await updateElement(
        tx,
        boardId,
        c,
        cards.some((card) => card.id === c.id)
      );
    }
  }
}

async function placeCard(
  tx: Prisma.TransactionClient,
  boardId: string,
  c: Extract<Edit, { kind: "move" | "addCard" }>,
  positions: Map<string, number>
) {
  const pos = (positions.get(c.listId) ?? 0) + 1000;
  positions.set(c.listId, pos);
  if (c.kind === "move") {
    await tx.card.update({
      where: { id: c.cardId, boardId },
      data: { listId: c.listId, pos },
    });
  } else {
    await addCard(tx, c.card, { boardId, listId: c.listId, pos });
  }
}

function updateElement(
  tx: Prisma.TransactionClient,
  boardId: string,
  c: Extract<Edit, { kind: "rename" | "archive" }>,
  isCard: boolean
) {
  const where = { id: c.id, boardId };
  const data = c.kind === "archive" ? { closed: true } : { name: c.name };
  return isCard
    ? tx.card.update({ where, data })
    : tx.list.update({ where, data });
}

async function addList(
  tx: Prisma.TransactionClient,
  boardId: string,
  definition: Plan["lists"][number],
  pos: number
) {
  const list = await tx.list.create({
    data: { boardId, name: definition.name, pos },
  });
  for (const [i, card] of definition.cards.entries()) {
    await addCard(tx, card, { boardId, listId: list.id, pos: (i + 1) * 1000 });
  }
}

async function appendChecklist(
  tx: Prisma.TransactionClient,
  cardId: string,
  group: Card["checklists"][number]
) {
  const last = await tx.checklist.aggregate({
    where: { cardId },
    _max: { pos: true },
  });
  await tx.checklist.create({
    data: {
      ...checklistData(group, 0),
      cardId,
      pos: (last._max.pos ?? 0) + 1000,
    },
  });
}
