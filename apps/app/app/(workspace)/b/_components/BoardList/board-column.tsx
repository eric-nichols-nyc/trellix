"use client";

import { CollisionPriority } from "@dnd-kit/abstract";
import { useSortable } from "@dnd-kit/react/sortable";
import { cn } from "@repo/design-system/lib/utils";
import { memo, useCallback, useEffect, useState } from "react";
import type { RoadmapFocus, TaskCounts } from "@/lib/board/checklist-progress";
import { ListCard } from "../ListCard/list-card";
import { ListFooter } from "../ListFooter/list-footer";
import { ListHeader } from "../ListHeader/list-header";

export type BoardColumnProps = {
  readOnly: boolean;
  phase?: TaskCounts;
  focus?: RoadmapFocus;
  boardKey: string;
  columnIndex: number;
  listId: string;
  title: string;
  cardIds: string[];
  cardTitles: Record<string, string>;
  cardDescriptions: Record<string, string>;
  cardAttachmentCounts: Record<string, number>;
  cardDueDates: Record<string, Date>;
  cardCommentCounts: Record<string, number>;
  cardChecklists: Record<
    string,
    { completed: number; due: string | null; total: number }
  >;
  cardCovers: Record<
    string,
    { coverColor: string | null; coverImage: string | null }
  >;
  cardCompleted: Record<string, boolean>;
  onCardCompletedChange: (cardId: string, completed: boolean) => void;
  onCardTitleChange: (cardId: string, title: string) => void;
  /** Optional header debug: suggested vs server `pos` for this column. */
  listPosDebug?: { suggested: number; stored: number };
  onOpenCard?: (cardId: string) => void;
};

// List IDs are stable across short-link and UUID routes, and across reorders.
function useListCollapse(listId: string) {
  const key = `trellix:collapsed-list:${listId}`;
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    try {
      setCollapsed(localStorage.getItem(key) === "1");
    } catch {
      setCollapsed(false);
    }
  }, [key]);

  function toggle() {
    setCollapsed(!collapsed);
    try {
      if (collapsed) {
        localStorage.removeItem(key);
      } else {
        localStorage.setItem(key, "1");
      }
    } catch {
      // The toggle still works for this visit when storage is unavailable.
    }
  }
  return { collapsed, toggle };
}

export const BoardColumn = memo(function BoardColumnFrame({
  readOnly,
  phase,
  focus,
  boardKey,
  columnIndex,
  listId,
  title,
  cardIds,
  cardTitles,
  cardDescriptions,
  cardAttachmentCounts,
  cardDueDates,
  cardCommentCounts,
  cardChecklists,
  cardCovers,
  cardCompleted,
  onCardCompletedChange,
  onCardTitleChange,
  listPosDebug,
  onOpenCard,
}: BoardColumnProps) {
  const { collapsed: savedCollapse, toggle } = useListCollapse(listId);
  const collapsed = !readOnly && savedCollapse;
  const { ref, targetRef, handleRef, isDragging } = useSortable({
    disabled: readOnly,
    id: listId,
    index: columnIndex,
    type: "column",
    data: { collapsed },
    accept: collapsed ? ["column"] : ["column", "item"],
    collisionPriority: CollisionPriority.Low,
  });

  const setColRef = useCallback(
    (node: HTMLLIElement | null) => {
      ref(readOnly ? null : node);
      targetRef(readOnly ? null : node);
    },
    [ref, targetRef, readOnly]
  );

  const [quickAddOpen, setQuickAddOpen] = useState(false);

  return (
    <li
      className={cn(
        "flex max-h-full min-h-0 shrink-0 flex-col",
        collapsed ? "w-10" : "w-[270px]",
        isDragging ? "opacity-0" : ""
      )}
      ref={setColRef}
    >
      <div className="flex max-h-full min-h-0 flex-1 flex-col gap-2 overflow-hidden rounded-lg bg-[rgb(16,18,4)]">
        {readOnly ? (
          <div className="flex items-start justify-between gap-2 px-4 pt-3">
            <h2 className="wrap-anywhere font-semibold text-sm text-zinc-100">
              {title}
            </h2>
            {phase !== undefined && (
              <span className="shrink-0 rounded bg-white/10 px-1.5 py-0.5 text-xs text-zinc-300 tabular-nums">
                {phase.completed}/{phase.total}
                <span className="sr-only"> tasks completed</span>
              </span>
            )}
          </div>
        ) : (
          <ListHeader
            boardKey={boardKey}
            cardCount={cardIds.length}
            collapsed={collapsed}
            dragHandleRef={handleRef}
            listId={listId}
            listPosDebug={listPosDebug}
            onOpenCardQuickAdd={() => setQuickAddOpen(true)}
            onToggle={toggle}
            title={title}
          />
        )}
        {!collapsed && (
          <ol
            className={cn(
              "mx-[4px] my-0 flex min-h-0 flex-1 list-none flex-col gap-2 overflow-y-auto overscroll-y-contain p-0",
              readOnly ? "pb-1" : ""
            )}
          >
            {cardIds.map((cardId, index) => (
              <ListCard
                attachmentCount={cardAttachmentCounts[cardId] ?? 0}
                boardKey={boardKey}
                cardId={cardId}
                checklistCompleted={cardChecklists[cardId]?.completed}
                checklistDue={cardChecklists[cardId]?.due}
                checklistTotal={cardChecklists[cardId]?.total}
                columnId={listId}
                commentCount={cardCommentCounts[cardId] ?? 0}
                completed={cardCompleted[cardId] ?? false}
                coverColor={cardCovers[cardId]?.coverColor ?? null}
                coverImage={cardCovers[cardId]?.coverImage ?? null}
                description={cardDescriptions[cardId]}
                dueDate={cardDueDates[cardId]}
                focus={focus?.id === cardId ? focus : null}
                index={index}
                key={cardId}
                onCardCompletedChange={(next) =>
                  onCardCompletedChange(cardId, next)
                }
                onCardTitleChange={(nextTitle) =>
                  onCardTitleChange(cardId, nextTitle)
                }
                onOpenCard={
                  onOpenCard === undefined
                    ? undefined
                    : () => {
                        onOpenCard(cardId);
                      }
                }
                readOnly={readOnly}
                title={cardTitles[cardId] ?? "Card"}
              />
            ))}
          </ol>
        )}
        {!(readOnly || collapsed) && (
          <ListFooter
            boardKey={boardKey}
            listId={listId}
            onQuickAddOpenChange={setQuickAddOpen}
            quickAddOpen={quickAddOpen}
          />
        )}
      </div>
    </li>
  );
});
