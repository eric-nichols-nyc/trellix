import { notFound } from "next/navigation";
import { getMyBoards } from "@/lib/api/boards/get-boards";
import { getMyWorkspaces } from "@/lib/api/workspaces/get-my-workspaces";
import { resolveWorkspaceFromSegment } from "@/lib/workspaces/workspace-routing";
import { WorkspaceBoardsDashboard } from "../_components/workspace-dashboard/workspace-boards-dashboard";

type WorkspaceIdPageProps = {
  params: Promise<{ id: string }>;
};

export default async function WorkspaceIdPage({
  params,
}: WorkspaceIdPageProps) {
  const { id: segment } = await params;

  let workspaces: Awaited<ReturnType<typeof getMyWorkspaces>> = [];
  try {
    workspaces = await getMyWorkspaces();
  } catch (error) {
    console.error("Could not load workspaces", error);
    return (
      <p className="p-6" role="alert">
        Could not load workspaces. Refresh to try again.
      </p>
    );
  }

  const workspace = resolveWorkspaceFromSegment(workspaces, segment);
  if (!workspace) {
    notFound();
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

  return (
    <WorkspaceBoardsDashboard
      boards={boards}
      workspace={{
        id: workspace.id,
        name: workspace.name,
        description: workspace.description,
      }}
    />
  );
}
