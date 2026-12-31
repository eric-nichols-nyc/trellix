import { cn } from "@repo/design-system/lib/utils";
import { Crosshair } from "lucide-react";
import { RoadmapProgress } from "@/components/roadmap-progress";
import type { BoardDetail } from "@/types/board-detail";

import { BoardLists } from "./board-lists";
import { useBoardListsCardData } from "./use-board-lists-card-data";

type BoardListProps = {
  /** Full board so lists + cards stay in sync with the cached query payload. */
  board: BoardDetail;
  boardKey: string;
};

/** Horizontal scroll; vertical overflow is handled inside each list column. */
export const BoardList = ({ board, boardKey }: BoardListProps) => {
  const cardData = useBoardListsCardData(board);
  const { overall, focus } = cardData;
  return (
    <>
      {board.roadmap !== undefined && (
        <section
          aria-label="Overall roadmap progress"
          className="flex shrink-0 flex-wrap items-center gap-x-5 gap-y-1.5 bg-black/70 px-4 py-2 text-white"
        >
          <div className="flex w-full items-center gap-3 sm:w-80">
            <span className="font-medium text-sm">Overall</span>
            <RoadmapProgress label="Overall progress" {...overall} />
          </div>
          {focus !== undefined && (
            <button
              className="flex min-w-0 max-w-full cursor-pointer items-center gap-2 rounded py-1 text-left text-sm hover:underline focus-visible:outline-2 focus-visible:outline-white"
              onClick={() => {
                const target = document.getElementById(
                  `roadmap-focus-${focus.id}`
                );
                target?.focus({ preventScroll: true });
                target
                  ?.closest("li")
                  ?.scrollIntoView({ block: "nearest", inline: "nearest" });
              }}
              title={focus.name}
              type="button"
            >
              <Crosshair aria-hidden className="shrink-0" size={16} />
              <span className="shrink-0 text-xs text-zinc-300">
                Current focus
              </span>
              <span className="truncate underline underline-offset-2">
                {focus.name}
              </span>
            </button>
          )}
        </section>
      )}
      <div
        className={cn(
          "mt-[12px] flex min-h-0 min-w-0 flex-1 flex-col overflow-x-auto overflow-y-hidden px-[15px]",
          // Keep the last card and its excerpt above the fixed workspace navigation.
          focus !== undefined && "scroll-px-[15px] pb-18"
        )}
      >
        <BoardLists board={board} boardKey={boardKey} cardData={cardData} />
      </div>
    </>
  );
};
