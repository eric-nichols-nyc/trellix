import { syncRoadmap } from "@/lib/api/boards/import-roadmap-client";
import type { BoardDetail } from "@/types/board-detail";
import { readConnectedFile } from "./local-roadmap";
import { parseRoadmap } from "./parse-roadmap";
import { rememberedHandle, revision } from "./roadmap-access";

type Scope = { ownerId: string; workspaceId: string; boardId: string };
export async function syncFromFile(
  origin: string,
  scope: Scope,
  saved: NonNullable<BoardDetail["roadmap"]>
) {
  const handle = await rememberedHandle(scope).catch(() => null);
  if (!handle) {
    return { status: "restore" } as const;
  }
  const file = await readConnectedFile(origin, handle);
  if (file.status === "too-large") {
    throw new Error("Use Markdown no larger than 1 MiB and retry.");
  }
  if (file.status !== "ready" || file.name !== saved.filename) {
    return { status: "restore" } as const;
  }
  const parsed = parseRoadmap(file.bytes, { sync: true });
  if ("error" in parsed) {
    throw new Error(parsed.error);
  }
  const digest = await revision(file.bytes);
  const result = await syncRoadmap(
    scope.boardId,
    parsed.roadmap,
    {
      filename: file.name,
      revision: digest,
      baseRevision: saved.revision,
      baseSyncedAt: saved.syncedAt ?? null,
    },
    async () => {
      // Parsing and token retrieval may take time. Check the bytes again
      // immediately before posting the validated snapshot.
      const latest = await readConnectedFile(origin, handle);
      if (
        latest.status !== "ready" ||
        latest.name !== file.name ||
        (await revision(latest.bytes)) !== digest
      ) {
        throw new Error(
          "The file changed or became unavailable. Check the file and sync again."
        );
      }
    }
  );
  return { status: "saved", ...result } as const;
}

export function syncSummary(result: {
  added: number;
  updated: number;
  focusChanged: boolean;
}) {
  const changes =
    result.added || result.updated
      ? [`${result.added} added, ${result.updated} updated`]
      : [];
  if (result.focusChanged) {
    changes.push("Focus updated");
  }
  return changes.length
    ? `Roadmap synced · ${changes.join(" · ")}`
    : "Roadmap synced · No changes";
}
