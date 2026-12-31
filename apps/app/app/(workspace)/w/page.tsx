import { redirect } from "next/navigation";
import { getMyBoards } from "@/lib/api/boards/get-boards";
import { getMyWorkspaces } from "@/lib/api/workspaces/get-my-workspaces";
import { workspaceUrlSegment } from "@/lib/workspaces/workspace-routing";
import { WorkspaceBoardsDashboard } from "./_components/workspace-dashboard/workspace-boards-dashboard";

export default async function WorkSpacePage() {
  let workspaces: Awaited<ReturnType<typeof getMyWorkspaces>> = [];
  try {
    workspaces = await getMyWorkspaces();
    if (workspaces.length === 0) {
      console.warn(
        "[workspace page] GET /workspaces/mine returned 0 rows. If a row exists in the DB, its ownerId must match your app User.id for the current account."
      );
    }
  } catch (error) {
    console.error("Could not load workspaces", error);
    return (
      <p className="p-6" role="alert">
        Could not load workspaces. Refresh to try again.
      </p>
    );
  }

  if (workspaces.length > 0) {
    const segment = workspaceUrlSegment(workspaces[0]);
    const target = `/w/${segment}`;
    redirect(target);
  }

  let boards: readonly unknown[] = [];
  try {
    const userBoards = await getMyBoards();
    if (Array.isArray(userBoards)) {
      boards = userBoards;
    }
  } catch {
    return (
      <p className="p-6" role="alert">
        Could not load boards. Refresh to try again.
      </p>
    );
  }

  return <WorkspaceBoardsDashboard boards={boards} workspace={null} />;
}
