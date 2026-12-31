"use client";
import { useWorkspaceShellWorkspaces } from "../../../_components/workspace-shell-context";
import { HeaderCreateStackedPopover } from "../global-header/header-create-stacked-popover";

export type CreateNewBoardTileProps = {
  readonly className?: string;
  readonly workspaceId: string | null;
};

export function CreateNewBoardTile({
  workspaceId,
  className = "",
}: CreateNewBoardTileProps) {
  const workspace = useWorkspaceShellWorkspaces().find(
    (w) => w.id === workspaceId
  );
  return (
    <HeaderCreateStackedPopover
      className={`h-[120px] w-full whitespace-normal rounded-xl bg-zinc-700 px-4 text-white hover:bg-zinc-600 ${className}`}
      popoverContentProps={{ align: "start" }}
      triggerLabel={
        workspace ? `Create new board in ${workspace.name}` : "Create new board"
      }
      workspaceId={workspaceId}
    />
  );
}
