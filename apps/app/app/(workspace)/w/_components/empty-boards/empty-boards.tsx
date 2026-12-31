"use client";
import { useWorkspaceShellWorkspaces } from "../../../_components/workspace-shell-context";
import { HeaderCreateStackedPopover } from "../global-header/header-create-stacked-popover";

export function EmptyBoards({
  workspaceId,
}: {
  readonly workspaceId: string | null;
}) {
  const workspace = useWorkspaceShellWorkspaces().find(
    (w) => w.id === workspaceId
  );
  return (
    <section
      aria-labelledby="empty-boards-heading"
      className="flex flex-col items-center gap-3 rounded-lg border border-chrome-divider border-dashed bg-muted/20 px-6 py-16 text-center"
    >
      <h2 className="font-medium text-lg" id="empty-boards-heading">
        No boards yet
      </h2>
      <p className="text-muted-foreground text-sm">
        Create a board in {workspace?.name ?? "this workspace"} or start with a
        template.
      </p>
      <HeaderCreateStackedPopover
        triggerLabel="Create new board"
        workspaceId={workspaceId}
      />
    </section>
  );
}
