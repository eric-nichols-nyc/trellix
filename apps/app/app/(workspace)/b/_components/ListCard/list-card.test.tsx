import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ListCard } from "./list-card";

const sortable = vi.hoisted(() => vi.fn());
vi.mock("@dnd-kit/react/sortable", () => ({
  useSortable: (options: unknown) => {
    sortable(options);
    return {
      ref: vi.fn(),
      targetRef: vi.fn(),
      handleRef: vi.fn(),
      isDragging: false,
    };
  },
}));

vi.mock("@/lib/auth/client", () => ({
  useAuth: () => ({
    getToken: vi.fn().mockResolvedValue("test-token"),
  }),
}));

vi.mock("@/lib/api/cards/update-card-client", () => ({
  updateCardClient: vi.fn().mockResolvedValue({ completed: false }),
}));

vi.mock("@/lib/toast", () => ({
  toast: { error: vi.fn() },
}));

function renderWithQuery(ui: ReactNode) {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
  return render(
    <QueryClientProvider client={client}>{ui}</QueryClientProvider>
  );
}

function listCardProps(onOpenCard?: () => void) {
  return {
    boardKey: "board-key",
    cardId: "card-1",
    columnId: "list-1",
    index: 0,
    title: "My task",
    completed: false,
    onCardCompletedChange: vi.fn(),
    onOpenCard,
    attachmentCount: 0,
    commentCount: 0,
    description: undefined as string | undefined,
    dueDate: undefined as Date | undefined,
    startDate: undefined as Date | undefined,
    checklistTotal: undefined as number | undefined,
    checklistCompleted: undefined as number | undefined,
    checklistDue: undefined as string | null | undefined,
  };
}

describe("ListCard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("opens a connected card without dragging, editing or toggling completion", () => {
    const open = vi.fn();
    const props = listCardProps(open);
    renderWithQuery(<ListCard {...props} readOnly />);
    expect(sortable).toHaveBeenCalledWith(
      expect.objectContaining({ disabled: true })
    );
    expect(screen.queryByRole("checkbox")).toBeNull();
    expect(screen.getAllByRole("button")).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "My task" }));
    expect(open).toHaveBeenCalledTimes(1);
    expect(props.onCardCompletedChange).not.toHaveBeenCalled();
  });

  it("calls onOpenCard when the card surface is clicked (title area)", () => {
    const onOpenCard = vi.fn();
    renderWithQuery(<ListCard {...listCardProps(onOpenCard)} />);

    fireEvent.click(screen.getByText("My task"));

    expect(onOpenCard).toHaveBeenCalledTimes(1);
  });

  it("does not call onOpenCard when the more-options control is clicked", () => {
    const onOpenCard = vi.fn();
    renderWithQuery(<ListCard {...listCardProps(onOpenCard)} />);

    fireEvent.click(
      screen.getByRole("button", { name: "More options for card: My task" })
    );

    expect(onOpenCard).not.toHaveBeenCalled();
  });

  it("credits an Unsplash cover and keeps the photo clickable separately from its links", () => {
    const onOpen = vi.fn();
    const image =
      "https://images.unsplash.com/photo-river?ixid=sample#unsplash=artist&name=River+Artist";
    renderWithQuery(<ListCard {...listCardProps(onOpen)} coverImage={image} />);
    const author = screen.getByRole("link", { name: "River Artist" });
    expect(author).toHaveAttribute(
      "href",
      "https://unsplash.com/@artist?utm_source=trellix&utm_medium=referral"
    );
    fireEvent.click(author);
    expect(onOpen).not.toHaveBeenCalled();
    const photo = screen.getByRole("presentation");
    expect(photo).toHaveAttribute("src", image);
    fireEvent.click(photo);
    expect(onOpen).toHaveBeenCalledOnce();
    fireEvent.error(photo);
    expect(screen.queryByText("River Artist")).toBeNull();
    expect(screen.getByText("My task")).toBeVisible();
  });

  it("does not throw when onOpenCard is omitted and the surface is clicked", () => {
    renderWithQuery(<ListCard {...listCardProps(undefined)} />);

    expect(() => {
      fireEvent.click(screen.getByText("My task"));
    }).not.toThrow();
  });
});
