// @vitest-environment node
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { parseRoadmap } from "@/lib/roadmaps/parse-roadmap";
import {
  connectedBoard,
  standaloneBoard,
} from "@/lib/roadmaps/standalone-board";

function project(source: string) {
  const parsed = parseRoadmap(new TextEncoder().encode(source).buffer, {
    strict: true,
  });
  if ("error" in parsed) {
    throw new Error(parsed.error);
  }
  return standaloneBoard(parsed.roadmap);
}

const taskPattern = /^- \[[ x]\] /gm;
const checkedPattern = /^- \[x\] /gm;

it("imports our roadmap once in order, including grouped deferred tasks and no notes-only card", () => {
  const source = readFileSync(
    new URL("../../../Roadmap.md", import.meta.url),
    "utf8"
  );
  const board = project(source);
  const lists = board.lists;
  const cards = lists.flatMap((l) => l.cards);
  const tasks = cards.flatMap((c) => c.checklists.flatMap((g) => g.items));
  expect(lists).toHaveLength(9);
  expect(lists.at(-1)?.name).toBe("To Do Later");
  expect(lists.at(-1)?.cards.map((c) => c.name)).toEqual([
    "Version 2 ideas from PRD §16",
    "Earlier ideas that need a separate scope decision",
  ]);
  const later = lists
    .at(-1)
    ?.cards.flatMap((card) =>
      card.checklists.flatMap((group) => group.items.map((task) => task.name))
    );
  const deferred = source.split("## To Do Later")[1];
  expect(later).toHaveLength(deferred.match(taskPattern)?.length ?? 0);
  expect(new Set(later).size).toBe(later?.length);
  expect(cards).toHaveLength(44);
  expect(lists[3].cards.at(-1)?.name).toBe(
    "3.8 — Agent-selected Unsplash card covers"
  );
  expect(tasks).toHaveLength(source.match(taskPattern)?.length ?? 0);
  expect(tasks.filter((t) => t.completed)).toHaveLength(
    source.match(checkedPattern)?.length ?? 0
  );
  expect(lists[0].cards[9].name).toContain("0.10");
});

it("retains feature text, link destinations, list notes and checked states without copying raw markup", () => {
  const board = project(
    "# Demo\n## Phase 1 — Start\nList notes here\n### 1.1 — Build\nRead [this](spec.md)\n#### Verify\n- [x] Done\n- [ ] Next"
  );
  expect(board.lists).toHaveLength(1);
  expect(board.lists[0].cards[0]).toEqual({
    name: "1.1 — Build",
    description: "Read this (spec.md)\n\nList notes: List notes here",
    checklists: [
      {
        name: "Verify",
        items: [
          { name: "Done", completed: true },
          { name: "Next", completed: false },
        ],
      },
    ],
  });
});

it("keeps source locations and independent checkboxes only in the connected projection", () => {
  const parsed = parseRoadmap(
    new TextEncoder().encode(
      "# Plan\n## Phase 1 — Start\n### 1.1 — Build\n- [ ] Parent\n  - [x] Child\n    - [ ] Deep\n## To Do Later\n### Extra\n- [x] Later"
    ).buffer,
    { strict: true }
  );
  if ("error" in parsed) {
    throw new Error(parsed.error);
  }
  const { roadmap } = parsed;
  const [phase, later] = connectedBoard(roadmap).lists;
  expect(phase.cards[0]).toMatchObject({ number: "1.1", line: 3 });
  expect(phase.cards[0].checklists[0].items).toMatchObject([
    { line: 4, depth: 0, completed: false },
    { line: 5, depth: 1, parentLine: 4, completed: true },
    { line: 6, depth: 2, parentLine: 5, completed: false },
  ]);
  expect(later).toMatchObject({
    line: 7,
    number: null,
    cards: [{ line: 8, name: "Extra" }],
  });
  expect(roadmap.counts).toMatchObject({ total: 3, completed: 1 });
  expect(
    standaloneBoard(roadmap).lists[0].cards[0].checklists[0].items[1]
  ).toEqual({ name: "Child", completed: true });
});
