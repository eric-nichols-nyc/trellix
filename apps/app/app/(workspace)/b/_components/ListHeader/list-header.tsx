import { cn } from "@repo/design-system/lib/utils";
import { FoldHorizontal, GripVertical, UnfoldHorizontal } from "lucide-react";
import type { HTMLAttributes, Ref } from "react";

import { ListTitle } from "../ListTitle/list-title";

import { OverflowMenu } from "./overflow-menu";

type ListHeaderProps = {
  title: string;
  cardCount: number;
  collapsed: boolean;
  onToggle?: () => void;
  /** When both are set, the list title is editable (PATCH list name). */
  listId?: string;
  boardKey?: string;
  /** Opens the list footer card composer (header overflow “Add card”). */
  onOpenCardQuickAdd?: () => void;
  dragHandleProps?: HTMLAttributes<HTMLButtonElement>;
  /** `@dnd-kit/react` sortable column handle (callback ref). */
  dragHandleRef?: (element: Element | null) => void;
  /** Debug: suggested `List.pos` for current column order vs stored `storedListPos`. */
  listPosDebug?: { suggested: number; stored: number };
};

export const ListHeader = ({
  boardKey,
  title,
  cardCount,
  collapsed,
  onToggle,
  listId,
  dragHandleProps,
  dragHandleRef,
  onOpenCardQuickAdd,
}: ListHeaderProps) => {
  const count = `${cardCount} ${cardCount === 1 ? "card" : "cards"}`;
  const action = `${collapsed ? "Expand" : "Collapse"} list ${title}`;
  const label = collapsed ? `${action}, ${count}` : action;
  return (
    <header
      className={cn(
        "flex min-h-0 items-center",
        collapsed ? "flex-col pb-1" : "mx-1 h-8 shrink-0 gap-1 px-2 pt-2"
      )}
    >
      <button
        aria-label="Drag list"
        className={cn(
          "flex shrink-0 cursor-grab touch-none items-center justify-center rounded p-0.5 text-white/50 hover:bg-white/10 hover:text-white/80 active:cursor-grabbing",
          collapsed ? "order-last h-6 w-8" : "-ml-1"
        )}
        ref={dragHandleRef as Ref<HTMLButtonElement> | undefined}
        type="button"
        {...dragHandleProps}
      >
        <GripVertical
          aria-hidden
          className={cn("size-4 shrink-0", collapsed === true && "rotate-90")}
        />
      </button>
      {!collapsed && (
        <>
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <ListTitle boardKey={boardKey} listId={listId} title={title} />
          </div>
          <span className="text-white/65 text-xs tabular-nums" title={count}>
            {cardCount}
          </span>
        </>
      )}
      <button
        aria-expanded={!collapsed}
        aria-label={label}
        className={cn(
          "flex cursor-pointer items-center justify-center rounded-md text-white/65 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-sky-300",
          collapsed
            ? "min-h-0 w-full flex-col gap-2 pt-3 pb-1"
            : "size-6 shrink-0"
        )}
        onClick={onToggle}
        title={action}
        type="button"
      >
        {collapsed ? (
          <>
            <UnfoldHorizontal aria-hidden className="size-4 shrink-0" />
            <span className="min-h-0 truncate font-semibold text-sm text-white/90 [writing-mode:vertical-rl]">
              {title}
            </span>
            <span className="shrink-0 text-xs tabular-nums [writing-mode:vertical-rl]">
              {cardCount}
            </span>
          </>
        ) : (
          <FoldHorizontal aria-hidden className="size-4" />
        )}
      </button>
      {!collapsed && boardKey && listId && onOpenCardQuickAdd ? (
        <OverflowMenu
          boardKey={boardKey}
          listId={listId}
          listTitle={title}
          onAddCard={onOpenCardQuickAdd}
        />
      ) : null}
    </header>
  );
};
