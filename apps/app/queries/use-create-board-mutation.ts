"use client";

import { useMutation } from "@tanstack/react-query";
import { useRef } from "react";
import {
  type CreateBoardClientInput,
  createBoardClient,
} from "@/lib/api/boards/create-board-client";
import { useAuth } from "@/lib/auth/client";

/**
 * Authenticated `POST /api/boards` — blank board (color/photo) or `templateId` for Nest bundled templates.
 */
export function useCreateBoardMutation() {
  const { getToken } = useAuth();

  const pending = useRef<{ fingerprint: string; id: string } | null>(null);
  return useMutation({
    mutationFn: async (input: CreateBoardClientInput) => {
      const token = await getToken();
      if (!token) {
        throw new Error("Not authenticated");
      }
      const fingerprint = JSON.stringify(input);
      if (pending.current?.fingerprint !== fingerprint) {
        pending.current = { fingerprint, id: crypto.randomUUID() };
      }
      const result = await createBoardClient(input, token, pending.current.id);
      pending.current = null;
      return result;
    },
  });
}
