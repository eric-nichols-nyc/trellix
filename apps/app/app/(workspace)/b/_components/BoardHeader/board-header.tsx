import { cn } from "@repo/design-system/lib/utils";
import type { BoardBackgroundStyleSource } from "@/lib/board/get-board-background-style";
import type { BoardDetail } from "@/types/board-detail";
import { BoardHeaderOptions } from "../BoardHeaderOptions/board-header-options";
import { BoardMenuButton } from "../BoardMenuPopover/board-menu-button";
import { BoardName } from "../BoardName/board-name";
import { RoadmapFileAccess } from "./roadmap-file-access";

type BoardHeaderProps = {
  roadmap?: BoardDetail["roadmap"];
  ownerId?: string;
  boardBackground: BoardBackgroundStyleSource;
  boardId: string;
  boardKey: string;
  boardName: string;
  starred: boolean;
  workspaceId: string;
};

export const BoardHeader = ({
  roadmap,
  ownerId,
  boardBackground,
  boardId,
  boardKey,
  boardName,
  starred,
  workspaceId,
}: BoardHeaderProps) => (
  <header className="dark relative p-[12px] js-board-header">
    <div
      aria-hidden
      className={cn(
        "pointer-events-none absolute inset-0",
        boardBackground.backgroundImage ? "bg-black/55" : "bg-black/40"
      )}
    />
    <div className="relative z-10 flex min-w-0 items-center justify-between gap-2 max-lg:flex-wrap sm:gap-3">
      <div
        className={cn(
          "min-w-0 flex-1",
          Boolean(boardBackground.backgroundImage) && "[--foreground:white]"
        )}
      >
        <BoardName boardId={boardId} boardKey={boardKey} name={boardName} />
      </div>
      {roadmap !== undefined && ownerId !== undefined && (
        <RoadmapFileAccess
          boardId={boardId}
          key={boardId}
          ownerId={ownerId}
          roadmap={roadmap}
          workspaceId={workspaceId}
        />
      )}
      <div
        className={`flex min-w-0 shrink-0 items-center gap-1 sm:gap-2 ${roadmap ? "max-lg:w-full max-lg:justify-end" : ""}`}
      >
        <BoardHeaderOptions
          boardId={boardId}
          boardKey={boardKey}
          starred={starred}
          workspaceId={workspaceId}
        />
        <BoardMenuButton
          boardBackground={boardBackground}
          boardId={boardId}
          boardKey={boardKey}
          boardName={boardName}
          connected={!!roadmap}
          starred={starred}
        />
      </div>
    </div>
  </header>
);
