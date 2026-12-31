import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { BoardList } from "@/app/(workspace)/b/_components/BoardList/board-list";
import { RoadmapProgress } from "@/components/roadmap-progress";
import {
  type BoardDetail,
  normalizeBoardDetailPayload,
} from "@/types/board-detail";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("@/lib/auth/client", () => ({
  useAuth: () => ({ getToken: vi.fn() }),
}));

const roadmap = { filename: "Plan.md", revision: "saved", focus: "1.1" };
const feature = {
  id: "feature",
  name: "1.1 — Build",
  roadmap: { number: "1.1" },
  completed: true,
  checklists: [
    {
      items: [
        { name: "Build first", completed: false, roadmap: { depth: 0 } },
        { completed: true, roadmap: { depth: 1 } },
      ],
    },
    { items: [{ completed: true, roadmap: { depth: 0 } }] },
  ],
};
const empty = {
  id: "empty",
  name: "1.2 — Plan",
  roadmap: { number: "1.2" },
  checklists: [{ items: [] }],
};
const phase = { id: "phase", name: "Phase 1", roadmap: { deferred: false } };
const later = {
  id: "later",
  name: "To Do Later",
  roadmap: { deferred: true },
  cards: [{ ...feature, id: "future", name: "Future" }],
};

function view(
  lists: unknown[],
  connection: BoardDetail["roadmap"] | null = roadmap
) {
  const board = normalizeBoardDetailPayload({
    id: "board",
    roadmap: connection,
    lists,
  });
  return (
    <QueryClientProvider client={new QueryClient()}>
      <BoardList board={board} boardKey="board" />
    </QueryClientProvider>
  );
}

function summary() {
  return screen.getByRole("region", { name: "Overall roadmap progress" });
}

it("counts independent rows across checklists and excludes deferred and archived work", () => {
  const lists = [
    {
      ...phase,
      cards: [feature, empty, { ...feature, id: "old", closed: true }],
    },
    {
      id: "next",
      name: "Phase 2",
      cards: [
        {
          id: "extra",
          name: "2.1 — Test",
          checklists: [{ items: [{ completed: false }] }],
        },
      ],
    },
    { id: "archive", closed: true, cards: [feature] },
    later,
  ];
  render(view(lists));
  expect(screen.getAllByRole("progressbar")).toHaveLength(3);
  expect(
    screen.getByRole("progressbar", { name: "Overall progress" })
  ).toHaveAttribute("aria-valuetext", "2 of 4 complete (50%)");
  expect(summary()).toHaveTextContent("2 / 4 tasks");
  expect(summary()).toHaveTextContent("50%");
  expect(summary()).toHaveTextContent("1.1 — Build");
  expect(screen.getByText("2/3")).toBeVisible();
  expect(screen.getByText("0/1")).toBeVisible();
  const [partial, blank, next, deferred] = screen.getAllByTestId("list-card");
  expect(partial).toHaveTextContent("2 / 3 tasks");
  expect(partial).toHaveTextContent("Build first");
  expect(screen.getAllByText("First incomplete task")).toHaveLength(1);
  expect(partial).toHaveTextContent("67%");
  expect(blank).toHaveTextContent("No tasks");
  expect(next).toHaveTextContent("0%");
  expect(deferred).toHaveTextContent("Future");
  expect(deferred).not.toHaveTextContent("%");
  expect(screen.queryByTitle("Checklist 2/3")).toBeNull();
});

it("handles empty phases, empty checklists and an unresolved focus without dividing by zero", () => {
  render(
    view([{ ...phase, cards: [empty] }, { id: "none", cards: [] }, later])
  );
  expect(screen.queryByRole("progressbar")).toBeNull();
  expect(summary()).toHaveTextContent("No tasks");
  expect(summary()).not.toHaveTextContent("%");
  expect(summary()).not.toHaveTextContent("Current focus");
  expect(screen.getAllByText("No tasks")).toHaveLength(2);
  expect(screen.getAllByText("0/0")).toHaveLength(2);
});

it("reserves 100% for the last checkbox", () => {
  const { rerender } = render(<RoadmapProgress completed={200} total={201} />);
  expect(screen.getByText("99%")).toBeVisible();
  rerender(<RoadmapProgress completed={201} total={201} />);
  expect(screen.getByText("100%")).toBeVisible();
});

it("retains the ordinary checklist badge and editing controls without a connection", () => {
  render(view([{ ...phase, cards: [feature] }], null));
  expect(
    screen.queryByRole("region", { name: "Overall roadmap progress" })
  ).toBeNull();
  expect(screen.queryByText("First incomplete task")).toBeNull();
  expect(screen.queryByText("Current focus")).toBeNull();
  expect(screen.getByTitle("Checklist 2/3")).toBeVisible();
  expect(screen.getByRole("checkbox")).toBeInTheDocument();
});

const target = {
  ...empty,
  shortLink: "plan",
  checklists: [
    { items: [{ name: "Earlier", completed: true }] },
    {
      items: [
        { name: "Parent", completed: true },
        { name: "Nested", completed: false, roadmap: { depth: 1 } },
        { name: "Later", completed: false },
      ],
    },
  ],
};

it("jumps to the saved feature and describes its first unchecked row across groups", () => {
  render(
    view([{ ...phase, cards: [feature, target] }], { ...roadmap, focus: "1.2" })
  );
  const [other, current] = screen.getAllByTestId("list-card");
  const button = within(current).getByRole("button", {
    current: true,
    name: "Current focus 1.2 — Plan",
  });
  expect(button).toHaveAccessibleDescription("First incomplete task Nested");
  expect(current).not.toHaveTextContent("Later");
  expect(other).not.toHaveTextContent("Build first");
  expect(other).not.toHaveTextContent("Current focus");
  current.scrollIntoView = vi.fn();
  fireEvent.click(
    within(summary()).getByRole("button", { name: "Current focus 1.2 — Plan" })
  );
  expect(current.scrollIntoView).toHaveBeenCalledOnce();
  expect(button).toHaveFocus();
  fireEvent.mouseLeave(button);
  expect(button).toHaveFocus();
  expect(push).not.toHaveBeenCalled();
  fireEvent.click(button);
  expect(push).toHaveBeenCalledWith("/c/plan");
});

it("keeps explicit focus after completion until the saved focus changes", () => {
  const saved = { ...roadmap, focus: "1.2" };
  const { rerender } = render(
    view([{ ...phase, cards: [feature, target] }], saved)
  );
  const complete = { ...target, checklists: [target.checklists[0]] };
  const lists = [{ ...phase, cards: [feature, complete] }];
  rerender(view(lists, saved));
  expect(screen.getByRole("button", { current: true })).toHaveTextContent(
    complete.name
  );
  expect(screen.queryByText("First incomplete task")).toBeNull();
  rerender(view(lists));
  expect(screen.getByRole("button", { current: true })).toHaveTextContent(
    feature.name
  );
  expect(screen.getByText("Build first")).toBeVisible();
  rerender(view([{ ...phase, cards: [feature, empty] }], saved));
  expect(screen.getByRole("button", { current: true })).toHaveTextContent(
    empty.name
  );
  expect(screen.queryByText("First incomplete task")).toBeNull();
});

it.each([
  ["missing", undefined, [feature]],
  ["unknown", "9.9", [feature]],
  ["ambiguous", "1.1", [feature, { ...feature, id: "duplicate" }]],
  ["archived or deferred only", "1.1", [target, { ...feature, closed: true }]],
] as const)("selects nothing for %s focus", (_, focus, cards) => {
  render(view([{ ...phase, cards }, later], { ...roadmap, focus }));
  expect(within(summary()).queryByRole("button")).toBeNull();
  expect(screen.queryByRole("button", { current: true })).toBeNull();
  expect(screen.queryByText("Current focus")).toBeNull();
  expect(screen.queryByText("First incomplete task")).toBeNull();
});
