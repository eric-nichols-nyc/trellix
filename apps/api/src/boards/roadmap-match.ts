import { ConflictException } from "@nestjs/common";
import type { RoadmapMapping } from "../../generated/prisma/client";
import type { SyncInput } from "./roadmap-connection";

type Named = { name: string };
type Task =
  SyncInput["lists"][number]["cards"][number]["checklists"][number]["items"][number];
type SavedTask = Named & { roadmap: RoadmapMapping | null };

export function mapping(
  row: Named & { roadmap: RoadmapMapping | null },
  boardId: string
) {
  if (row.roadmap?.boardId !== boardId) {
    throw new ConflictException(
      `Missing mapping for “${row.name}”. Check the saved board before retrying.`
    );
  }
  return row.roadmap;
}

export function unique<T>(rows: T[], key: (row: T) => string, context: string) {
  const result = new Map<string, T>();
  for (const row of rows) {
    const label = key(row);
    if (result.has(label)) {
      throw new ConflictException(
        `Duplicate “${label}” in ${context}. Give each entry a distinct name or number and retry.`
      );
    }
    result.set(label, row);
  }
  return result;
}

export function missing(row: Named, context: string): never {
  throw new ConflictException(
    `Could not match “${row.name}” in ${context}. Restore the original entry and retry. Sync cannot remove items.`
  );
}

// For unnumbered siblings, require a unique extension or shortening
// of the original wording. An unrelated replacement is a possible removal.
function clearEdit(before: string, after: string) {
  const a = before.toLowerCase();
  const b = after.toLowerCase();
  const [short, long] = a.length < b.length ? [a, b] : [b, a];
  return (
    long === short || long.startsWith(`${short} `) || long.endsWith(` ${short}`)
  );
}

export function matchNames<T extends Named>(
  saved: T[],
  next: Named[],
  context: string
) {
  const old = unique(saved, (row) => row.name, context);
  const incoming = unique(next, (row) => row.name, context);
  const additions = next.filter((row) => !old.has(row.name));
  const renamed = new Map<string, T>();
  for (const row of saved) {
    if (incoming.has(row.name)) {
      continue;
    }
    const candidates = additions.filter((entry) =>
      clearEdit(row.name, entry.name)
    );
    if (candidates.length !== 1 || renamed.has(candidates[0].name)) {
      missing(row, context);
    }
    renamed.set(candidates[0].name, row);
  }
  return next.map((row) => old.get(row.name) ?? renamed.get(row.name));
}

function byParent<T>(rows: T[], parent: (row: T) => number | null) {
  const children = new Map<number | null, T[]>();
  for (const row of rows) {
    const key = parent(row);
    const group = children.get(key) ?? [];
    group.push(row);
    children.set(key, group);
  }
  return children;
}

// Lines link children to parents within ONE snapshot. Across snapshots
// descend through already matched parents, independent of line and state.
export function matchTasks<T extends SavedTask>(
  boardId: string,
  saved: T[],
  next: Task[],
  context: string
) {
  const before = byParent(saved, (row) => mapping(row, boardId).parentLine);
  const after = byParent(next, (row) => row.parentLine ?? null);
  const matches = new Map<Task, T>();
  function siblings(
    oldLine: number | null,
    newLine: number | null,
    label: string
  ) {
    const tasks = after.get(newLine) ?? [];
    const paired = matchNames(before.get(oldLine) ?? [], tasks, label);
    for (const [i, row] of paired.entries()) {
      if (row) {
        matches.set(tasks[i], row);
      }
    }
  }
  siblings(null, null, context);
  for (const task of next) {
    const row = matches.get(task);
    if (row) {
      siblings(
        mapping(row, boardId).line,
        task.line,
        `${context} / ${task.name}`
      );
    } else {
      unique(after.get(task.line) ?? [], (child) => child.name, task.name);
    }
  }
  if (matches.size !== saved.length) {
    throw new ConflictException(
      `Cannot verify the task hierarchy in ${context}. Check the saved board before retrying.`
    );
  }
  return matches;
}
