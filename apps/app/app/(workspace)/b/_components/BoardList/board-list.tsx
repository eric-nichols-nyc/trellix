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
            <p className="min-w-0 truncate text-sm sm:flex-1" title={focus}>
              <span className="mr-2 text-xs text-zinc-300">Current focus</span>{" "}
              {focus}
            </p>
          )}
        </section>
      )}
      <div className="mt-[12px] flex min-h-0 min-w-0 flex-1 flex-col overflow-x-auto overflow-y-hidden px-[15px]">
        <BoardLists board={board} boardKey={boardKey} cardData={cardData} />
      </div>
    </>
  );
};
