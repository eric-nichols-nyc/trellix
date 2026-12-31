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

async function request(path: string, body?: string) {
  const origin = nestPublicBaseUrl();
  if (!isLocalRoadmapOrigin(origin)) {
    throw new Error("Markdown import requires a local Trellix API.");
  }
  const token = await getToken();
  if (!token) {
    throw new Error("Sign in again to import this board.");
  }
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
  if (response.status === 401) {
    throw new Error("Sign in again to import this board.");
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
      "The board exceeds import limits or contains invalid items. Check the roadmap and try again."
    );
  }
  if (response.status === 409) {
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
