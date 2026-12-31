"use client";

import { usePathname } from "next/navigation";
import {
  getBoardId,
  getBoardStringField,
  getBoardWorkspaceId,
} from "@/lib/boards/board-list-utils";
import {
  resolveWorkspaceFromSegment,
  workspaceSegmentFromPathname,
  workspaceUrlSegment,
} from "@/lib/workspaces/workspace-routing";
import { useWorkspaceShellWorkspaces } from "../../../_components/workspace-shell-context";
import { HeaderUtilityButtons } from "../header-utility-buttons/header-utility-buttons";
import {
  HeaderSearchBoardsPopover,
  type HeaderSearchWorkspaceSummary,
} from "../search/header-search-boards-popover";
import { UserMenu } from "../user/user-menu";
import { GlobalHeaderBrand } from "./global-header-brand";
import { HeaderCreateStackedPopover } from "./header-create-stacked-popover";

type GlobalHeaderProperties = {
  readonly title?: string;
  /** Default workspace for header “Create board” (fallback when no workspace or board is active). */
  readonly workspaceId?: string | null;
  readonly initialBoards?: readonly unknown[];
  readonly workspaceSummaries?: readonly HeaderSearchWorkspaceSummary[];
};

export const GlobalHeader = ({
  title = "Dashboard",
  workspaceId = null,
  initialBoards = [],
  workspaceSummaries = [],
}: GlobalHeaderProperties) => {
  const path = usePathname() ?? "";
  const workspaces = useWorkspaceShellWorkspaces();
  const segment = workspaceSegmentFromPathname(path);
  const boardKey = path.startsWith("/b/") ? path.split("/")[2] : null;
  const board = boardKey
    ? initialBoards.find(
        (b) =>
          getBoardId(b) === boardKey ||
          getBoardStringField(b, "shortLink") === boardKey
      )
    : undefined;
  const destination = segment
    ? resolveWorkspaceFromSegment(workspaces, segment)
    : workspaces.find(
        (w) => w.id === (getBoardWorkspaceId(board) ?? workspaceId)
      );
  return (
    <header
      className="flex min-h-12 min-w-0 w-full items-center justify-between gap-1 overflow-x-auto border-chrome-divider border-b bg-background px-2 min-[360px]:gap-2 sm:gap-3 sm:px-4 md:px-8"
      data-testid="global-header"
    >
      <div className="shrink-0">
        <GlobalHeaderBrand
          href={
            destination
              ? `/w/${encodeURIComponent(workspaceUrlSegment(destination))}`
              : "/w"
          }
          title={title}
        />
      </div>
      <div className="mx-0 flex min-w-0 max-w-2xl flex-1 items-center gap-2 min-[360px]:mx-2 sm:mx-4">
        <div className="min-w-0 flex-1">
          <HeaderSearchBoardsPopover
            initialBoards={initialBoards}
            workspaceSummaries={workspaceSummaries}
          />
        </div>
        <HeaderCreateStackedPopover
          className="shrink-0"
          triggerProps={{ "data-testid": "header-create-button" }}
          workspaceId={destination?.id ?? workspaceId}
        />
      </div>
      <div className="flex shrink-0 items-center gap-1 sm:gap-2">
        <HeaderUtilityButtons />
        <UserMenu />
      </div>
    </header>
  );
};
