import type { Heading, ListItem, Paragraph, RootContent } from "mdast";
import { fromMarkdown } from "mdast-util-from-markdown";
import { gfmTaskListItemFromMarkdown } from "mdast-util-gfm-task-list-item";
import { toString as text } from "mdast-util-to-string";
import { gfmTaskListItem } from "micromark-extension-gfm-task-list-item";

type Task = {
  line: number;
  checked: boolean;
  depth: number;
  parentLine?: number;
  paragraphs: Paragraph[];
};
type Group = {
  line: number;
  title: string;
  tasks: Task[];
  description: Paragraph[];
};
export type Feature = {
  line: number;
  number: string;
  title: string;
  description: Paragraph[];
  checklists: Group[];
};
type Phase = {
  line: number;
  number: string;
  title: string;
  description: Paragraph[];
  cards: Feature[];
};
export type Roadmap = {
  title: string;
  phases: Phase[];
  deferred: Group[];
  deferredLine?: number;
  focus?: string;
  warnings: string[];
  counts: {
    cards: number;
    checklists: number;
    completed: number;
    total: number;
  };
};
export type Preview = { roadmap: Roadmap } | { error: string };

const phaseHeading = /^phase\s+(\d+)\s*[-–—:]\s*(.+)$/i;
const cardHeading = /^(\d+(?:\.\d+)+)\s*[-–—:]\s*(.+)$/;
const focusLabel = /^current focus\s*[-–—:]\s*/i;
const focusNumber = /^(\d+(?:\.\d+)+)(?=$|[\s,.:–—-])/;
const malformed = /^#{2,6}[^#\s]/m;

function lineOf(node: Pick<RootContent, "position">) {
  return node.position?.start.line ?? 1;
}

function group(title: string, line: number): Group {
  return { title, line, tasks: [], description: [] };
}

// Work from Markdown blocks so fenced examples and inline code never become tasks.
function project(
  blocks: RootContent[],
  strict: boolean,
  sync: boolean
): Preview {
  let formatError: string | undefined;
  const roadmap: Roadmap = {
    title: "",
    phases: [],
    deferred: [],
    warnings: [],
    counts: { cards: 0, checklists: 0, completed: 0, total: 0 },
  };
  const phaseNumbers = new Set<string>();
  const cardNumbers = new Map<string, number>();
  const focus = new Set<string>();
  let section: "intro" | "focus" | "active" | "deferred" | "unknown" = "intro";
  let phase: Phase | undefined;
  let card: Feature | undefined;
  let checklist: Group | undefined;
  const taskNames = new Set<string>();
  const groupNames = new Set<string>();

  function warn(node: RootContent, reason: string) {
    roadmap.warnings.push(`Line ${lineOf(node)} — ${reason}`);
  }

  function invalidStructure(node: RootContent, reason: string) {
    warn(node, reason);
    formatError ??= roadmap.warnings.at(-1);
  }

  function startGroup(title: string, node: RootContent) {
    if (groupNames.has(title)) {
      warn(node, `Duplicate checklist “${title}”.`);
    }
    groupNames.add(title);
    taskNames.clear();
    checklist = group(title, lineOf(node));
    if (section === "deferred") {
      roadmap.deferred.push(checklist);
    } else if (card) {
      card.checklists.push(checklist);
      roadmap.counts.checklists += 1;
    }
    return checklist;
  }

  function startSection(node: Heading, title: string) {
    phase = undefined;
    card = undefined;
    checklist = undefined;
    groupNames.clear();
    if (title.toLowerCase() === "current focus") {
      section = "focus";
      return;
    }
    if (title.toLowerCase() === "to do later") {
      roadmap.deferredLine ??= lineOf(node);
      section = "deferred";
      return;
    }
    const match = phaseHeading.exec(title);
    if (!match) {
      section = "unknown";
      invalidStructure(
        node,
        `Expected a heading like “## Phase 1 — Foundation”. Found “${title}”.`
      );
      return;
    }
    section = "active";
    const number = match[1];
    if (phaseNumbers.has(number)) {
      warn(node, `Duplicate phase number ${number}.`);
    }
    phaseNumbers.add(number);
    phase = { line: lineOf(node), number, title, cards: [], description: [] };
    roadmap.phases.push(phase);
  }

  function startCard(node: Heading, title: string) {
    card = undefined;
    checklist = undefined;
    groupNames.clear();
    const match = cardHeading.exec(title);
    if (!(phase && match)) {
      invalidStructure(
        node,
        `Expected a numbered feature like “### 1.1 — Setup” under a phase. Found “${title}”.`
      );
      return;
    }
    const number = match[1];
    const count = cardNumbers.get(number) ?? 0;
    if (count) {
      warn(node, `Duplicate feature number ${number}.`);
    }
    cardNumbers.set(number, count + 1);
    card = {
      line: lineOf(node),
      number,
      title,
      description: [],
      checklists: [],
    };
    phase.cards.push(card);
    roadmap.counts.cards += 1;
  }

  function heading(node: Heading) {
    const title = text(node).trim();
    if (node.depth === 2) {
      startSection(node, title);
    } else if (section === "deferred" && title) {
      startGroup(title, node);
    } else if (node.depth === 3) {
      startCard(node, title);
    } else if (node.depth === 4 && card && title) {
      startGroup(title, node);
    } else {
      // Do not attach children of malformed headings to the preceding feature.
      card = undefined;
      checklist = undefined;
      invalidStructure(
        node,
        `Unsupported heading “${title}”. Use “#### Checklist” under a numbered feature.`
      );
    }
  }

  function readFocus(node: Paragraph, value: string) {
    const number = focusNumber.exec(value.replace(focusLabel, ""))?.[1];
    if (number) {
      focus.add(number);
    } else if (focusLabel.test(value)) {
      (sync ? invalidStructure : warn)(
        node,
        "Include a feature number in the current focus."
      );
    }
  }

  function invalidHeading(node: Paragraph) {
    // Markdown allows a missing-space heading to continue a preceding list item.
    const part = node.children.find(
      (child) => child.type === "text" && malformed.test(child.value)
    );
    if (part?.type !== "text") {
      return false;
    }
    const line =
      lineOf(part) +
      part.value.slice(0, part.value.search(malformed)).split("\n").length -
      1;
    roadmap.warnings.push(
      `Line ${line} — Add a space after the heading markers.`
    );
    formatError ??= roadmap.warnings.at(-1);
    card = undefined;
    checklist = undefined;
    return true;
  }

  function paragraph(node: Paragraph) {
    if (invalidHeading(node)) {
      return;
    }
    const value = text(node).trim();
    const labeled = focusLabel.test(value);
    if (section === "focus" || (section === "intro" && labeled)) {
      readFocus(node, value);
      return;
    }
    if (section === "deferred") {
      (checklist ?? startGroup("To Do Later", node)).description.push(node);
    } else {
      (card ?? phase)?.description.push(node);
    }
  }

  function currentGroup(node: ListItem) {
    return (
      checklist ??
      startGroup(section === "deferred" ? "To Do Later" : "Tasks", node)
    );
  }

  const warnedGroups = new Set<Group>();
  function warnDeep(target: Group, node: ListItem) {
    if (!warnedGroups.has(target)) {
      warn(node, "Nested tasks beyond two levels are displayed at level two.");
      warnedGroups.add(target);
    }
  }

  function addTask(node: ListItem, depth: number, parentLine?: number) {
    const paragraphs = node.children.filter(
      (child) => child.type === "paragraph"
    );
    if (typeof node.checked !== "boolean") {
      paragraphs.forEach(paragraph);
      return;
    }
    if (paragraphs.some(invalidHeading)) {
      return;
    }
    if (!card && section !== "deferred") {
      invalidStructure(
        node,
        "Place tasks under a numbered feature like “### 1.1 — Setup”."
      );
      return;
    }
    const label = text(paragraphs).trim();
    if (!label) {
      invalidStructure(node, "Add text after the task checkbox.");
      return;
    }
    const target = currentGroup(node);
    if (depth > 1) {
      warnDeep(target, node);
    }
    if (taskNames.has(label)) {
      warn(node, "Duplicate task in this checklist. Both entries are shown.");
    }
    taskNames.add(label);
    target.tasks.push({
      line: lineOf(node),
      checked: node.checked,
      depth,
      parentLine,
      paragraphs,
    });
    if (section !== "deferred") {
      roadmap.counts.total += 1;
      roadmap.counts.completed += Number(node.checked);
    }
  }

  // Only checkboxes can be parents. Plain bullets are notes.
  function childPosition(item: ListItem, depth: number, parent?: number) {
    return typeof item.checked === "boolean"
      ? { childDepth: depth + 1, parent: lineOf(item) }
      : { childDepth: depth, parent };
  }

  function addItems(items: ListItem[], depth: number, parentLine?: number) {
    for (const item of items) {
      addTask(item, depth, parentLine);
      const { childDepth, parent } = childPosition(item, depth, parentLine);
      for (const child of item.children) {
        if (child.type === "list") {
          addItems(child.children, childDepth, parent);
        } else if (child.type !== "paragraph" && child.type !== "code") {
          warn(child, "Unsupported block inside a task was excluded.");
        }
      }
    }
  }

  for (const block of blocks) {
    switch (block.type) {
      case "heading":
        if (block.depth === 1) {
          if (roadmap.title || section !== "intro") {
            return { error: "Use one project title before the phases." };
          }
          roadmap.title = text(block).trim();
        } else {
          heading(block);
        }
        break;
      case "paragraph":
        paragraph(block);
        break;
      case "list":
        addItems(block.children, 0);
        break;
      case "code":
      case "thematicBreak":
        break;
      default:
        warn(block, `Unsupported Markdown block (${block.type}) was excluded.`);
    }
  }
  if (strict && formatError) {
    return { error: formatError };
  }
  return finish(roadmap, cardNumbers, focus, sync);
}

function finish(
  roadmap: Roadmap,
  cardNumbers: Map<string, number>,
  focus: Set<string>,
  sync: boolean
): Preview {
  if (!roadmap.title) {
    return {
      error: "Add a project title starting with # before the first phase.",
    };
  }
  if (roadmap.phases.length === 0 || roadmap.counts.cards === 0) {
    return {
      error:
        roadmap.warnings[0] ??
        "Include a phase and at least one numbered feature.",
    };
  }
  const [focusedNumber] = focus;
  if (focus.size === 1 && cardNumbers.get(focusedNumber) === 1) {
    roadmap.focus = focusedNumber;
  } else if (focus.size > 0) {
    const message = "Current focus does not identify one unique feature.";
    if (sync) {
      return { error: `${message} Check the feature number and retry.` };
    }
    roadmap.warnings.push(message);
  }
  return { roadmap };
}

export function parseRoadmap(
  bytes: ArrayBuffer,
  { strict = false, sync = false } = {}
): Preview {
  try {
    const source = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    if (source.includes("\0")) {
      return { error: "Choose a UTF-8 Markdown text file." };
    }
    const root = fromMarkdown(source, {
      extensions: [gfmTaskListItem()],
      mdastExtensions: [gfmTaskListItemFromMarkdown()],
    });
    return project(root.children, strict || sync, sync);
  } catch {
    return {
      error:
        "Unable to parse this document. Choose a UTF-8 Markdown file with a supported structure.",
    };
  }
}
