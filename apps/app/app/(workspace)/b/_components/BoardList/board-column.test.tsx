import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { BoardColumn, type BoardColumnProps } from "./board-column";

vi.mock("@dnd-kit/react/sortable", () => ({
  useSortable: () => ({ ref: vi.fn(), targetRef: vi.fn(), handleRef: vi.fn() }),
}));
vi.mock("@/lib/auth/client", () => ({
  useAuth: () => ({ getToken: vi.fn() }),
}));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
});

function columns(cards: string[] = ["museum"], readOnly = false) {
  const props: BoardColumnProps = {
    readOnly,
    title: "Sunday",
    boardKey: "paris",
    listId: "day",
    columnIndex: 0,
    cardIds: cards,
    cardTitles: { museum: "Louvre", park: "Tuileries" },
    cardDescriptions: {},
    cardAttachmentCounts: {},
    cardDueDates: {},
    cardCommentCounts: {},
    cardChecklists: {},
    cardCovers: {},
    cardCompleted: {},
    onCardCompletedChange: vi.fn(),
    onCardTitleChange: vi.fn(),
  };
  return (
    <QueryClientProvider client={new QueryClient()}>
      <ul>
        <BoardColumn {...props} />
        <BoardColumn
          {...props}
          cardIds={[]}
          columnIndex={1}
          listId="prep"
          title="Packing"
        />
      </ul>
    </QueryClientProvider>
  );
}

const sundayToggle = /list Sunday/;

function button(name: string) {
  return screen.getByRole("button", { name });
}

it("collapses lists independently, keeps focus and restores the latest cards", () => {
  const view = render(columns());
  const toggle = button("Collapse list Sunday");
  toggle.focus();
  fireEvent.click(toggle);
  expect(button("Expand list Sunday, 1 card")).toHaveFocus();
  expect(toggle).toHaveAttribute("aria-expanded", "false");
  expect(screen.queryByText("Louvre")).toBeNull();
  expect(
    screen.queryByRole("button", { name: "List actions: Sunday" })
  ).toBeNull();
  fireEvent.click(button("Collapse list Packing"));
  view.rerender(columns(["museum", "park"]));
  fireEvent.click(button("Expand list Sunday, 2 cards"));
  expect(button("Collapse list Sunday")).toHaveAttribute(
    "aria-expanded",
    "true"
  );
  expect(screen.getByText("Louvre")).toBeVisible();
  expect(screen.getByText("Tuileries")).toBeVisible();
  expect(button("Expand list Packing, 0 cards")).toBeVisible();
});

it("remembers collapsed lists across visits until expanded", () => {
  const first = render(columns());
  fireEvent.click(button("Collapse list Sunday"));
  first.unmount();
  const second = render(columns());
  fireEvent.click(button("Expand list Sunday, 1 card"));
  second.unmount();
  render(columns());
  expect(button("Collapse list Sunday")).toBeVisible();
});

it("can toggle when browser storage is blocked", () => {
  vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
    throw new Error("blocked");
  });
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new Error("blocked");
  });
  render(columns());
  fireEvent.click(button("Collapse list Sunday"));
  fireEvent.click(button("Expand list Sunday, 1 card"));
  expect(screen.getByText("Louvre")).toBeVisible();
});

it("keeps connected roadmap cards visible despite a saved collapse preference", () => {
  localStorage.setItem("trellix:collapsed-list:day", "1");
  render(columns(["museum"], true));
  expect(screen.getByText("Louvre")).toBeVisible();
  expect(screen.getByRole("heading", { name: "Sunday" })).toBeVisible();
  expect(screen.queryByRole("button", { name: sundayToggle })).toBeNull();
});
