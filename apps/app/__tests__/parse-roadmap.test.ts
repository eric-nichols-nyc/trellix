// @vitest-environment node
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { parseRoadmap } from "@/lib/roadmaps/parse-roadmap";

const encode = (input: string) => new TextEncoder().encode(input).buffer;
const heading = "# Release\n## Phase 1 — Plan\n### 1.1 — Start\n";
const checkedLine = /^- \[x\] /gm;
const activeItem = /^- \[[ x]\] /gm;
const focusLine = /^\*\*Current focus — (\d+\.\d+)/m;

function parse(source: string) {
  const bytes = encode(source);
  const result = parseRoadmap(bytes);
  if ("error" in result) {
    throw new Error(result.error);
  }
  return result.roadmap;
}

it("matches the active Trellix document as its progress changes", () => {
  const source = readFileSync(
    new URL("../../../Roadmap.md", import.meta.url),
    "utf8"
  );
  const [active, deferred] = source.split("## To Do Later");
  const roadmap = parse(source);
  expect(roadmap.title).toBe("Trellix development roadmap");
  expect(roadmap.focus).toBe(focusLine.exec(active)?.[1]);
  expect(roadmap.phases.map((phase) => phase.number)).toEqual([
    "0",
    "1",
    "2",
    "3",
    "4",
    "5",
    "6",
    "7",
  ]);
  expect(roadmap.phases[3].cards.map((card) => card.number)).toContain("3.7");
  expect(roadmap.phases[7].cards.map((card) => card.number)).toEqual([
    "5.3",
    "5.4",
    "7.1",
    "7.2",
  ]);
  expect(roadmap.counts).toEqual({
    cards: 42,
    checklists: 60,
    completed: active.match(checkedLine)?.length,
    total: active.match(activeItem)?.length,
  });
  expect(roadmap.deferred.flatMap((group) => group.tasks)).toHaveLength(
    deferred.match(activeItem)?.length ?? 0
  );
  expect(roadmap.warnings).toEqual([]);
});

it("maps the exact PRD §10.3 example independently of surrounding prose", () => {
  const prd = readFileSync(new URL("../../../PRD.md", import.meta.url), "utf8");
  const sample = prd.slice(
    prd.indexOf("# Project Roadmap", prd.indexOf("### 10.3 ")),
    prd.indexOf("The parser must also accommodate")
  );
  const roadmap = parse(sample);
  expect(roadmap.title).toBe("Project Roadmap");
  expect(roadmap.focus).toBe("1.1");
  expect(roadmap.phases).toHaveLength(1);
  expect(roadmap.counts).toEqual({
    cards: 2,
    checklists: 3,
    completed: 2,
    total: 7,
  });
  const [first, second] = roadmap.phases[0].cards;
  expect(first.checklists.map((group) => group.title)).toEqual([
    "Exercise 1 — Environment Setup",
    "Exercise 2 — Application Layout",
  ]);
  expect(first.description[0].children[0]).toMatchObject({
    value: "A brief description of the feature.",
  });
  expect(first.checklists[0].tasks.map((task) => task.checked)).toEqual([
    true,
    true,
    false,
  ]);
  expect(second.checklists[0].title).toBe("Tasks");
  expect(roadmap.warnings).toEqual([]);
});

it("keeps UTF-8 content and string IDs in source order while excluding deferred tasks", () => {
  const roadmap = parse(
    [
      "\uFEFF# Café",
      "## Current Focus",
      "[0.10, New](#feature)",
      "## Phase 0 - Plan",
      "### 0.10 — New",
      "- [X] **Done**",
      "#### Check",
      "- [ ] [Docs](guide.md)",
      "### 0.1 — First",
      "## Phase 2 — Later",
      "## To Do Later",
      "- [x] Deferred",
    ].join("\r\n")
  );
  expect(roadmap.title).toBe("Café");
  expect(roadmap.focus).toBe("0.10");
  expect(roadmap.phases[0].cards.map((c) => c.number)).toEqual(["0.10", "0.1"]);
  expect(roadmap.phases[1].cards).toEqual([]);
  expect(roadmap.counts).toEqual({
    cards: 2,
    checklists: 2,
    completed: 1,
    total: 2,
  });
  expect(roadmap.deferred[0].tasks[0].checked).toBe(true);
});

it("ignores fenced and indented examples and inline checkbox text", () => {
  const roadmap = parse(
    heading +
      "\n~~~md\n### 2.2 — Skip\n- [x] Skip\n~~~\n\n    - [x] Indented\n\n`- [ ] Example`\n\n- [ ] Real"
  );
  expect(roadmap.counts).toEqual({
    cards: 1,
    checklists: 1,
    completed: 0,
    total: 1,
  });
});

it("retains duplicate entries without inventing a unique focus", () => {
  const roadmap = parse(
    heading.replace("## Phase", "**Current focus — 1.1**\n## Phase") +
      "- [x] Same\n- [ ] Same\n### 1.1 — Other"
  );
  expect(roadmap.focus).toBeUndefined();
  expect(roadmap.counts.total).toBe(2);
  expect(roadmap.warnings).toHaveLength(3);
});

it("warns without attaching tasks from a malformed sibling to a valid card", () => {
  const roadmap = parse(
    heading +
      "- [ ] Keep\n\n### Missing number\n- [ ] Outside\n##Broken\n- [ ] Another"
  );
  expect(roadmap.counts.total).toBe(1);
  expect(roadmap.warnings.join(" ")).toContain("Line 6");
  expect(roadmap.warnings.join(" ")).toContain("Add a space");
});

it("counts independent subtasks once and warns only beyond two levels", () => {
  const roadmap = parse(`${heading}- [ ] Parent\n  - [x] Child`);
  expect(roadmap.counts).toMatchObject({ completed: 1, total: 2 });
  expect(
    roadmap.phases[0].cards[0].checklists[0].tasks.map((task) => task.depth)
  ).toEqual([0, 1]);
  expect(roadmap.warnings).toEqual([]);
  const deep = parse(
    heading +
      "- [ ] Parent\n  - [x] Child\n    - [ ] Grandchild\n      - [x] More"
  );
  expect(deep.warnings).toHaveLength(1);
  expect(
    deep.phases[0].cards[0].checklists[0].tasks.map((t) => [
      t.depth,
      t.parentLine,
    ])
  ).toEqual([
    [0, undefined],
    [1, 4],
    [2, 5],
    [3, 6],
  ]);
});

it.each([
  "",
  "No structure",
  "## Phase 1 — Plan\n### 1.1 — Card",
  "# Empty\n## Phase 1 — Plan",
  `${heading}# Extra`,
  `${heading}\0`,
])("rejects invalid or incomplete input %s", (source) => {
  expect(parseRoadmap(encode(source))).toHaveProperty("error");
});

it("rejects malformed UTF-8", () => {
  expect(parseRoadmap(new Uint8Array([255, 254, 0]).buffer)).toHaveProperty(
    "error"
  );
});

it("never mutates source bytes while projecting a roadmap", () => {
  const bytes = encode(`\uFEFF${heading}- [X] Café\r\n`);
  const original = bytes.slice(0);
  expect(parseRoadmap(bytes)).toHaveProperty("roadmap");
  expect(new Uint8Array(bytes)).toEqual(new Uint8Array(original));
});

it("does not group tasks under an unrelated checkbox when a plain note intervenes", () => {
  const plan = parse(`${heading}- [ ] First\n- A note\n  - [x] Independent`);
  expect(
    plan.phases[0].cards[0].checklists[0].tasks.map((task) => task.depth)
  ).toEqual([0, 0]);
});
