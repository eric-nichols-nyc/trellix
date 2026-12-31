import { randomUUID } from "node:crypto";
import { ConflictException, NotFoundException } from "@nestjs/common";
import type { Prisma, RoadmapMapping } from "../../generated/prisma/client";
import { allocateUniqueCardShortLinkTx, escapeText } from "./board-content";
import type { SyncInput } from "./roadmap-connection";
import {
  mapping,
  matchNames,
  matchTasks,
  missing,
  unique,
} from "./roadmap-match";

type Tx = Prisma.TransactionClient;
const orderBy = { pos: "asc" } as const;

function loadLists(tx: Tx, boardId: string) {
  return tx.list.findMany({
    where: { boardId },
    orderBy,
    include: {
      roadmap: true,
      cards: {
        orderBy,
        include: {
          roadmap: true,
          checklists: {
            orderBy,
            include: {
              roadmap: true,
              items: { orderBy, include: { roadmap: true } },
            },
          },
        },
      },
    },
  });
}

type SavedList = Awaited<ReturnType<typeof loadLists>>[number];
type Phase = SyncInput["lists"][number];
function featureKey(row: { number: string | null; name: string }) {
  return row.number ?? `To Do Later / ${row.name}`;
}

function matchFeatures(boardId: string, saved: SavedList[], input: SyncInput) {
  const phases = unique(
    saved,
    (l) => mapping(l, boardId).number ?? "To Do Later",
    "saved phases"
  );
  const next = unique(input.lists, (l) => l.number ?? "To Do Later", "phases");
  for (const [key, list] of phases) {
    if (!next.has(key)) {
      missing(list, "phases");
    }
  }
  const cards = unique(
    saved.flatMap((l) => l.cards),
    (c) => {
      const m = mapping(c, boardId);
      return featureKey({ number: m.number, name: c.name });
    },
    "saved features"
  );
  const features = unique(
    input.lists.flatMap((l) => l.cards),
    featureKey,
    "features"
  );
  for (const [key, card] of cards) {
    if (!features.has(key)) {
      missing(card, "features");
    }
  }
  if (input.focus && !features.has(input.focus)) {
    throw new ConflictException(
      `Current focus ${input.focus} is missing. Choose a unique feature and retry.`
    );
  }
  return { phases, cards };
}

// Build the entire plan before executing any
// writes. Keep both the content IDs and the mapping IDs for existing rows.
function planChanges(
  tx: Tx,
  boardId: string,
  saved: SavedList[],
  input: SyncInput
) {
  const { phases, cards } = matchFeatures(boardId, saved, input);
  const writes: (() => Promise<unknown>)[] = [];
  const additions: Prisma.RoadmapMappingCreateManyInput[] = [];
  let updated = 0;

  function map(
    old: RoadmapMapping | null | undefined,
    phase: Phase,
    row: {
      line: number;
      number?: string | null;
      depth?: number;
      parentLine?: number;
    },
    target: Pick<
      Prisma.RoadmapMappingCreateManyInput,
      "listId" | "cardId" | "checklistId" | "itemId"
    >
  ) {
    const location = {
      line: row.line,
      depth: row.depth ?? 0,
      parentLine: row.parentLine ?? null,
    };
    if (!old) {
      additions.push({
        boardId,
        ...target,
        ...location,
        number: row.number,
        deferred: phase.number === null,
      });
    } else if (
      old.line !== location.line ||
      old.depth !== location.depth ||
      old.parentLine !== location.parentLine
    ) {
      writes.push(() =>
        tx.roadmapMapping.update({ where: { id: old.id }, data: location })
      );
    }
  }

  function planTasks(
    phase: Phase,
    {
      group,
      context,
    }: { group: Phase["cards"][number]["checklists"][number]; context: string },
    checklistId: string,
    prior?: SavedList["cards"][number]["checklists"][number]
  ) {
    const tasks = matchTasks(boardId, prior?.items ?? [], group.items, context);
    for (const [n, task] of group.items.entries()) {
      const item = tasks.get(task);
      const itemId = item?.id ?? randomUUID();
      const data = {
        name: task.name,
        completed: task.completed,
        pos: (n + 1) * 1000,
      };
      if (!item) {
        writes.push(() =>
          tx.checkItem.create({ data: { id: itemId, checklistId, ...data } })
        );
      } else if (
        item.name !== data.name ||
        item.completed !== data.completed ||
        item.pos !== data.pos
      ) {
        updated += 1;
        writes.push(() => tx.checkItem.update({ where: { id: itemId }, data }));
      }
      map(item?.roadmap, phase, task, { itemId });
    }
  }

  function checklists(
    phase: Phase,
    feature: Phase["cards"][number],
    cardId: string,
    old?: SavedList["cards"][number]
  ) {
    const groups = matchNames(
      old?.checklists ?? [],
      feature.checklists,
      feature.name
    );
    for (const [k, group] of feature.checklists.entries()) {
      const prior = groups[k];
      const checklistId = prior?.id ?? randomUUID();
      const name = group.name;
      const pos = (k + 1) * 1000;
      if (!prior) {
        writes.push(() =>
          tx.checklist.create({ data: { id: checklistId, cardId, name, pos } })
        );
      } else if (prior.name !== name || prior.pos !== pos) {
        updated += 1;
        writes.push(() =>
          tx.checklist.update({
            where: { id: checklistId },
            data: { name, pos },
          })
        );
      }
      map(prior && mapping(prior, boardId), phase, group, { checklistId });
      planTasks(
        phase,
        { group, context: `${feature.name} / ${name}` },
        checklistId,
        prior
      );
    }
  }

  function planCards(phase: Phase, listId: string) {
    for (const [j, feature] of phase.cards.entries()) {
      const card = cards.get(featureKey(feature));
      const cardId = card?.id ?? randomUUID();
      const data = {
        listId,
        name: feature.name,
        pos: (j + 1) * 1000,
        description:
          feature.description === undefined
            ? null
            : escapeText(feature.description),
      };
      if (!card) {
        writes.push(async () =>
          tx.card.create({
            data: {
              ...data,
              id: cardId,
              boardId,
              shortLink: await allocateUniqueCardShortLinkTx(tx),
            },
          })
        );
      } else if (
        card.name !== data.name ||
        card.description !== data.description ||
        card.listId !== listId ||
        card.pos !== data.pos
      ) {
        updated += 1;
        writes.push(() => tx.card.update({ where: { id: cardId }, data }));
      }
      map(card?.roadmap, phase, feature, { cardId });
      checklists(phase, feature, cardId, card);
    }
  }

  for (const [i, phase] of input.lists.entries()) {
    const list = phases.get(phase.number ?? "To Do Later");
    const listId = list?.id ?? randomUUID();
    const name = phase.name;
    const pos = (i + 1) * 1000;
    if (!list) {
      writes.push(() =>
        tx.list.create({ data: { id: listId, boardId, name, pos } })
      );
    } else if (list.name !== name || list.pos !== pos) {
      updated += 1;
      writes.push(() =>
        tx.list.update({ where: { id: listId }, data: { name, pos } })
      );
    }
    map(list?.roadmap, phase, phase, { listId });
    planCards(phase, listId);
  }
  if (additions.length) {
    writes.push(() => tx.roadmapMapping.createMany({ data: additions }));
  }
  return { writes, added: additions.length, updated };
}

export async function syncRoadmap(
  tx: Tx,
  boardId: string,
  userId: string,
  input: SyncInput
) {
  const where = {
    boardId,
    board: { userId, closed: false, workspace: { ownerId: userId } },
  };
  const saved = await tx.roadmapConnection.findFirst({
    where,
    select: { revision: true, filename: true, focus: true, syncedAt: true },
  });
  if (!saved) {
    throw new NotFoundException();
  }
  const stale = "The saved board changed. Reload the board and sync again.";
  if (saved.filename !== input.filename) {
    throw new ConflictException("Select the original roadmap file and retry.");
  }
  if (
    saved.revision !== input.baseRevision ||
    (saved.syncedAt?.toISOString() ?? null) !== input.baseSyncedAt
  ) {
    throw new ConflictException(stale);
  }

  const changed = input.revision !== saved.revision;
  const plan = changed
    ? planChanges(tx, boardId, await loadLists(tx, boardId), input)
    : { writes: [], added: 0, updated: 0 };
  const syncedAt = new Date(
    Math.max(Date.now(), (saved.syncedAt?.getTime() ?? 0) + 1)
  );
  const focus = changed ? (input.focus ?? null) : saved.focus;
  // Compare again on the write. Concurrent requests cannot both commit
  // against the same snapshot, even if the file later returns to old bytes.
  const claimed = await tx.roadmapConnection.updateMany({
    where: { ...where, revision: saved.revision, syncedAt: saved.syncedAt },
    data: { revision: input.revision, focus, syncedAt },
  });
  if (!claimed.count) {
    throw new ConflictException(stale);
  }
  for (const write of plan.writes) {
    await write();
  }
  return {
    added: plan.added,
    updated: plan.updated,
    focusChanged: focus !== saved.focus,
    syncedAt,
  };
}
