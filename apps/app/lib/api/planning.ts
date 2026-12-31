import { z } from "zod";
import { nestPublicBaseUrl } from "./nest-public-base-url";

const activities = {
  understanding: "Understanding your project…",
  researching: "Researching your public topic…",
  methodology: "Applying development preferences…",
  organizing: "Organizing lists and tasks…",
  background: "Finding an Unsplash background…",
  covers: "Finding photos for selected cards…",
  checking: "Checking your board…",
  applying: "Applying your changes…",
  saving: "Saving your board…",
  refining: "Preparing changes…",
};

const events = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("created"),
    boardKey: z.string().min(1).max(64),
    session: z
      .object({ revision: z.string().length(64), expiresAt: z.iso.datetime() })
      .optional(),
  }),
  z.object({
    type: z.literal("progress"),
    activity: z.enum([
      "understanding",
      "researching",
      "methodology",
      "organizing",
      "background",
      "covers",
      "checking",
      "applying",
      "saving",
      "refining",
    ]),
  }),
  z.object({
    type: z.literal("questions"),
    questions: z
      .array(
        z.object({
          question: z.string().trim().min(1).max(240),
          choices: z.array(z.string().trim().min(1).max(160)).min(2).max(5),
        })
      )
      .min(1)
      .max(2),
  }),
  z.object({
    type: z.literal("ready"),
    boardKey: z.uuid(),
    revision: z.string(),
    expiresAt: z.iso.datetime(),
  }),
  z.object({
    type: z.literal("proposal"),
    proposal: z.object({ changes: z.array(z.unknown()) }),
    summary: z.array(z.string()),
  }),
  z.object({ type: z.literal("error"), message: z.string() }),
  z.object({ type: z.literal("finished") }),
]);
export type PlanningEvent = z.infer<typeof events>;
export type PlanningSession = Extract<PlanningEvent, { type: "ready" }> & {
  personal?: true;
  requestId: string;
  workspaceId: string;
};
export const pendingPlan = (key: string) => ["planning", key] as const;

export async function planningAvailability(token: string | null) {
  if (!token) {
    throw new Error("Sign in to plan.");
  }
  const response = await fetch(
    `${nestPublicBaseUrl()}/api/planning/availability`,
    { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" }
  );
  if (!response.ok) {
    throw new Error("Planning unavailable");
  }
  return z
    .object({ enabled: z.boolean(), direct: z.boolean(), search: z.boolean() })
    .parse(await response.json());
}

export async function runPlanning(
  token: string | null,
  body: object,
  signal: AbortSignal,
  onProgress: (message: string) => void
) {
  if (!token) {
    throw new Error("Please sign in again.");
  }
  const response = await fetch(`${nestPublicBaseUrl()}/api/planning/runs`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
    signal,
    cache: "no-store",
  });
  if (response.status === 401) {
    throw new Error("Please sign in again.");
  }
  if (
    !(
      response.body &&
      response.headers.get("content-type")?.includes("application/x-ndjson")
    )
  ) {
    throw new Error("Couldn’t start planning. Check your input and retry.");
  }
  return readEvents(response.body, onProgress);
}

async function readEvents(
  stream: NonNullable<Response["body"]>,
  onProgress: (message: string) => void
) {
  const reader = stream.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) {
        break;
      }
      buffer += value;
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";
      for (const line of lines) {
        const event = events.parse(JSON.parse(line));
        if (event.type === "error") {
          throw new Error(event.message);
        }
        if (event.type !== "progress") {
          return event;
        }
        onProgress(activities[event.activity]);
      }
    }
    throw new Error("Connection interrupted. Please retry.");
  } finally {
    reader.releaseLock();
  }
}
