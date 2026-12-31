import type { BoardCard, BoardDetail } from "@/types/board-detail";

export type TaskCounts = { completed: number; total: number };

export type RoadmapFocus = {
  id: string;
  name: string;
  firstTask?: string;
};

function currentFocus(card: BoardCard): RoadmapFocus {
  // Board detail already orders both checklists and their flat rows by position.
  for (const checklist of card.checklists) {
    const first = checklist.items.find((item) => !item.completed);
    if (first) {
      return { id: card.id, name: card.name, firstTask: first.name };
    }
  }
  return { id: card.id, name: card.name };
}

function countTasks(card: BoardCard): TaskCounts {
  let completed = 0;
  let total = 0;
  // The saved rows are flat. Depth and collapsed state only affect display.
  for (const checklist of card.checklists) {
    for (const item of checklist.items) {
      total += 1;
      if (item.completed) {
        completed += 1;
      }
    }
  }
  return { completed, total };
}

export function checklistProgress(
  lists: BoardDetail["lists"],
  roadmap: BoardDetail["roadmap"]
) {
  const cardChecklists: Record<string, TaskCounts & { due: string | null }> =
    {};
  const phases: Record<string, TaskCounts> = {};
  const overall = { completed: 0, total: 0 };
  const focused: BoardCard[] = [];

  for (const list of lists) {
    if (list.closed || (roadmap && list.roadmapDeferred)) {
      continue;
    }
    const phase = { completed: 0, total: 0 };
    for (const card of list.cards.filter((entry) => !entry.closed)) {
      const counts = countTasks(card);
      cardChecklists[card.id] = { ...counts, due: card.dueDate };
      if (roadmap?.focus && card.roadmapNumber === roadmap.focus) {
        focused.push(card);
      }
      phase.completed += counts.completed;
      phase.total += counts.total;
    }
    phases[list.id] = phase;
    overall.completed += phase.completed;
    overall.total += phase.total;
  }
  return {
    cardChecklists,
    phases,
    overall,
    focus: focused.length === 1 ? currentFocus(focused[0]) : undefined,
  };
}
