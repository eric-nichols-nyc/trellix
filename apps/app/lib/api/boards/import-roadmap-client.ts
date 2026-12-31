import { z } from "zod";
import { nestPublicBaseUrl } from "@/lib/api/nest-public-base-url";
import { getToken } from "@/lib/auth/client";
import { isLocalRoadmapOrigin } from "@/lib/roadmaps/local-origin";
import type { Roadmap } from "@/lib/roadmaps/parse-roadmap";
import {
  connectedBoard,
  standaloneBoard,
} from "@/lib/roadmaps/standalone-board";

const workspaces = z.array(
  z.object({ id: z.uuid(), ownerId: z.uuid().optional(), name: z.string() })
);
const saved = z.object({
  id: z.uuid(),
  shortLink: z.string().min(1).nullable(),
});

async function request(
  path: string,
  body?: string,
  beforeSend?: () => Promise<void>
) {
  const origin = nestPublicBaseUrl();
  if (!isLocalRoadmapOrigin(origin)) {
    throw new Error("Markdown requires a local Trellix API.");
  }
  const token = await getToken();
  if (!token) {
    throw new Error("Sign in again and retry.");
  }
  await beforeSend?.();
  const response = await fetch(`${origin}/api/${path}`, {
    body,
    method: body ? "POST" : "GET",
    headers: {
      Authorization: `Bearer ${token}`,
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    cache: "no-store",
    redirect: "error",
  });
  return readResponse(response, path);
}

async function readResponse(response: Response, path: string) {
  if (response.status === 401) {
    throw new Error("Sign in again and retry.");
  }
  if (response.status === 403) {
    throw new Error("Choose a workspace you own.");
  }
  if (response.status === 404) {
    throw new Error(
      "Check the local API roadmap setting and workspace access."
    );
  }
  if (response.status === 400 || response.status === 413) {
    throw new Error(
      "The roadmap exceeds size limits or has invalid items. Check the file and try again."
    );
  }
  if (response.status === 409) {
    if (path.endsWith("/sync")) {
      const problem = z
        .object({ response: z.object({ message: z.string() }) })
        .safeParse(await response.json());
      throw new Error(
        problem.success
          ? problem.data.response.message
          : "Reload the board and try syncing again."
      );
    }
    throw new Error("This request was already used. Preview the file again.");
  }
  if (!response.ok) {
    throw new Error("The API could not complete the request. Try again.");
  }
  const result: unknown = await response.json();
  return result;
}

export async function importWorkspaces() {
  return workspaces.parse(await request("workspaces/mine"));
}

export async function importRoadmap(
  roadmap: Roadmap,
  workspaceId: string,
  requestId: string
) {
  const body = JSON.stringify({
    ...standaloneBoard(roadmap),
    workspaceId,
    requestId,
  });
  const board = saved.parse(await request("roadmaps/import", body));
  return board.shortLink ?? board.id;
}

export async function connectRoadmap(
  roadmap: Roadmap,
  connection: {
    workspaceId: string;
    requestId: string;
    sourceId: string;
    name: string;
    filename: string;
    revision: string;
  }
) {
  const body = JSON.stringify({ ...connectedBoard(roadmap), ...connection });
  return saved
    .extend({ existing: z.boolean() })
    .parse(await request("roadmaps/connect", body));
}

const syncResult = z.object({
  added: z.int().nonnegative(),
  updated: z.int().nonnegative(),
  focusChanged: z.boolean(),
  syncedAt: z.iso.datetime(),
});

export async function syncRoadmap(
  boardId: string,
  roadmap: Roadmap,
  source: {
    filename: string;
    revision: string;
    baseRevision: string;
    baseSyncedAt: string | null;
  },
  checkFile: () => Promise<void>
) {
  const { lists, focus } = connectedBoard(roadmap);
  const body = JSON.stringify({ lists, focus, ...source });
  return syncResult.parse(
    await request(
      `roadmaps/${encodeURIComponent(boardId)}/sync`,
      body,
      checkFile
    )
  );
}
