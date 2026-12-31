import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  fireEvent,
  renderHook,
  render as renderUI,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import type { ReactElement } from "react";
import { describe, expect, it, vi } from "vitest";
import { useBoardListsCardData } from "@/app/(workspace)/b/_components/BoardList/use-board-lists-card-data";
import { ChecklistBadge } from "@/app/(workspace)/b/_components/CardBadges/checklist-badge";
import {
  normalizeBoardCard,
  normalizeBoardDetailPayload,
} from "@/types/board-detail";
import { CardBackChecklist } from "./card-back-checklist";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));
vi.mock("@/lib/auth/client", () => ({
  useAuth: () => ({ getToken: async () => "test" }),
}));
const save = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api/cards/checklist-client", () => ({ saveChecklist: save }));
vi.mock("@/lib/toast", () => ({ toast: { error: vi.fn() } }));
function render(ui: ReactElement) {
  const client = new QueryClient();
  return renderUI(ui, {
    wrapper: ({ children }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  });
}

function savedCard() {
  return normalizeBoardCard({
    id: "card",
    name: "Ship the release",
    boardId: "board",
    listId: "list",
    pos: 1,
    checklists: [
      { id: "empty", cardId: "card", name: "Follow-up", pos: 30, items: [] },
      {
        id: "release",
        cardId: "card",
        name: "Release",
        pos: 20,
        items: [
          {
            id: "b",
            checklistId: "release",
            name: "Review",
            pos: 1,
            completed: false,
          },
        ],
      },
      {
        id: "prepare",
        cardId: "card",
        name: "Preparation",
        pos: 10,
        items: [
          {
            id: "c",
            checklistId: "prepare",
            name: "Review",
            pos: 2,
            completed: true,
          },
          {
            id: "a",
            checklistId: "prepare",
            name: "Build",
            pos: 1,
            completed: false,
          },
        ],
      },
    ],
  });
}

function group(name: string) {
  return within(screen.getByRole("region", { name }));
}

describe("CardBackChecklist", () => {
  it("protects mapped and empty checklists while allowing subtask collapse", () => {
    const card = savedCard();
    card.roadmapReadOnly = true;
    const items = card.checklists.find(
      (entry) => entry.id === "prepare"
    )?.items;
    if (!items) {
      throw new Error("Missing Preparation checklist");
    }
    for (const item of items) {
      item.roadmapDepth = item.name === "Build" ? 0 : 1;
    }
    const { rerender } = render(<CardBackChecklist card={card} />);
    for (const checkbox of screen.getAllByRole("checkbox")) {
      expect(checkbox).toBeDisabled();
    }
    expect(screen.queryByText("Add checklist")).toBeNull();
    expect(screen.queryByText("Add an item")).toBeNull();
    expect(screen.getAllByRole("button")).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Subtasks of Build" }));
    expect(group("Preparation").queryByText("Review")).toBeNull();
    expect(group("Preparation").getByText("50%")).toBeVisible();
    rerender(<CardBackChecklist card={{ ...card, checklists: [] }} />);
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("orders saved groups and items on reopen without reordering the input", () => {
    const card = savedCard();
    const { unmount } = render(<CardBackChecklist card={card} />);
    expect(screen.getAllByRole("heading")).toHaveLength(3);
    expect(card).toEqual(savedCard());
    unmount();
    render(<CardBackChecklist card={savedCard()} />);
    expect(
      screen.getAllByRole("heading").map((heading) => heading.textContent)
    ).toEqual(["Preparation", "Release", "Follow-up"]);
    const preparation = group("Preparation");
    expect(preparation.getAllByRole("checkbox")).toEqual([
      preparation.getByRole("checkbox", { name: "Build", checked: false }),
      preparation.getByRole("checkbox", { name: "Review", checked: true }),
    ]);
    expect(
      group("Release").getByRole("checkbox", { name: "Review" })
    ).not.toBeChecked();
    expect(preparation.getByText("50%")).toBeVisible();
    expect(group("Release").getByText("0%")).toBeVisible();
    expect(group("Follow-up").queryByRole("checkbox")).toBeNull();
    expect(group("Follow-up").getByText("No items yet")).toBeVisible();
  });

  it("reflects refreshed items even when the card timestamp is unchanged", () => {
    const { rerender } = render(<CardBackChecklist card={savedCard()} />);
    const refreshed = savedCard();
    refreshed.checklists[1].items[0].completed = true;
    rerender(<CardBackChecklist card={refreshed} />);
    expect(
      group("Preparation").getByRole("checkbox", { name: "Build" })
    ).not.toBeChecked();
    expect(group("Release").getByRole("checkbox")).toBeChecked();
    expect(group("Release").getByText("100%")).toBeVisible();
  });

  it("keeps server IDs and deletes only the selected item", async () => {
    const card = savedCard();
    const saved = {
      id: "server-item",
      name: "Publish",
      pos: 2,
      completed: false,
      checklistId: "empty",
    };
    save
      .mockResolvedValueOnce({ type: "item", item: saved })
      .mockResolvedValueOnce({ type: "delete", id: saved.id });
    render(<CardBackChecklist card={card} />);
    const empty = group("Follow-up");
    fireEvent.click(empty.getByRole("button", { name: "Add an item" }));
    fireEvent.change(empty.getByRole("textbox"), {
      target: { value: "Publish" },
    });
    fireEvent.click(empty.getByRole("button", { name: "Add" }));
    await empty.findByRole("checkbox", { name: "Publish" });
    fireEvent.click(empty.getByRole("button", { name: "Delete Publish" }));
    await waitFor(() => expect(empty.queryByRole("checkbox")).toBeNull());
    expect(save).toHaveBeenLastCalledWith(
      { type: "delete", id: "server-item" },
      "test"
    );
    expect(group("Preparation").getAllByRole("checkbox")).toHaveLength(2);
  });

  it("rolls back a failed checkbox save without toggling the card or another group", async () => {
    const card = savedCard();
    let reject!: (error: Error) => void;
    save.mockReturnValueOnce(
      new Promise((_, fail) => {
        reject = fail;
      })
    );
    render(<CardBackChecklist card={card} />);
    const box = group("Release").getByRole("checkbox");
    fireEvent.click(box);
    await waitFor(() => expect(box).toBeChecked());
    expect(save).toHaveBeenLastCalledWith(
      { type: "toggle", id: "b", completed: true },
      "test"
    );
    reject(new Error("failure"));
    await waitFor(() => expect(box).not.toBeChecked());
    expect(group("Preparation").getByText("50%")).toBeVisible();
    expect(card.completed).toBe(false);
  });

  it("matches the board badge to all saved items, including repeated labels", () => {
    const card = savedCard();
    const board = normalizeBoardDetailPayload({
      id: "board",
      lists: [{ id: "list", cards: [card] }],
    });
    const { result } = renderHook(() => useBoardListsCardData(board));
    render(
      <>
        <CardBackChecklist card={card} />
        <ChecklistBadge {...result.current.cardChecklists[card.id]} />
      </>
    );
    const done = screen.getAllByRole("checkbox", { checked: true }).length;
    const total = screen.getAllByRole("checkbox").length;
    expect(screen.getByTitle("Checklist 1/3")).toHaveTextContent(
      `${done}/${total}`
    );
  });
});
