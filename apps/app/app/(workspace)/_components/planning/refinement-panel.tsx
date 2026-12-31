"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  type PlanningEvent,
  type PlanningSession,
  pendingPlan,
  runPlanning,
} from "@/lib/api/planning";
import { useAuth } from "@/lib/auth/client";
import { boardDetailQueryKey } from "@/queries/board-detail-query";
import { BoardChat } from "./board-chat";
import { usePlanning } from "./use-planning";

type Proposal = Extract<PlanningEvent, { type: "proposal" }>;

export function RefinementPanel({ boardKey }: { boardKey: string }) {
  const client = useQueryClient();
  const router = useRouter();
  const { getToken } = useAuth();
  const [session, setSession] = useState<PlanningSession>();
  const { submit, status, error, cancel } = usePlanning();
  useEffect(() => {
    const queryKey = pendingPlan(boardKey);
    const pending = client.getQueryData<PlanningSession>(queryKey);
    if (pending) {
      client.removeQueries({ queryKey, exact: true });
      if (Date.parse(pending.expiresAt) > Date.now()) {
        setSession(pending);
      }
    }
  }, [boardKey, client]);
  useEffect(() => {
    if (!session) {
      return;
    }
    const timer = setTimeout(
      () => setSession(undefined),
      Date.parse(session.expiresAt) - Date.now()
    );
    return () => clearTimeout(timer);
  }, [session]);
  if (!session || session.boardKey !== boardKey) {
    return null;
  }
  const { workspaceId, requestId, revision, personal } = session;
  const base = { workspaceId, requestId, personal };
  function finish() {
    cancel();
    setSession(undefined);
    getToken()
      .then((token) =>
        runPlanning(
          token,
          { ...base, action: "finish" },
          AbortSignal.timeout(10_000),
          () => null
        )
      )
      .catch(() => null);
  }
  async function preview(instruction: string) {
    const event = await submit({
      ...base,
      action: "refine",
      instruction,
      revision,
    });
    return event?.type === "proposal" ? event : undefined;
  }
  async function apply(proposal: Proposal) {
    const event = await submit({
      ...base,
      action: "apply",
      revision,
      proposal: proposal.proposal,
    });
    if (event?.type !== "ready") {
      return false;
    }
    setSession({ ...event, ...base, boardKey });
    const keys = new Set([event.boardKey, boardKey]);
    await Promise.all(
      [...keys].map((key) =>
        client.invalidateQueries({ queryKey: boardDetailQueryKey(key) })
      )
    );
    router.refresh();
    return true;
  }
  return (
    <BoardChat
      apply={apply}
      error={error}
      finish={finish}
      preview={preview}
      status={status}
    />
  );
}
