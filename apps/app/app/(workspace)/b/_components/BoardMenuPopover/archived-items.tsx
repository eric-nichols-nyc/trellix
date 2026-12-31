"use client";

import { Button } from "@repo/design-system/components/ui/button";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Archive } from "lucide-react";
import { useState } from "react";
import { z } from "zod";
import { updateCardClient } from "@/lib/api/cards/update-card-client";
import { patchListClient } from "@/lib/api/lists/patch-list-client";
import { nestPublicBaseUrl } from "@/lib/api/nest-public-base-url";
import { useAuth } from "@/lib/auth/client";
import { toast } from "@/lib/toast";

const entries = z.array(z.object({ id: z.string(), name: z.string() }));
const schema = z.object({ lists: entries, cards: entries });

export function ArchivedItems({ boardId }: { boardId: string }) {
  const { getToken } = useAuth();
  const client = useQueryClient();
  const [open, setOpen] = useState(false);
  const queryKey = ["archive", boardId];
  const { data, isPending, isError } = useQuery({
    queryKey,
    enabled: open,
    staleTime: 0,
    queryFn: async () => {
      const token = await getToken();
      if (!token) {
        throw new Error("Sign in required");
      }
      const response = await fetch(
        `${nestPublicBaseUrl()}/api/boards/${encodeURIComponent(boardId)}/archive`,
        { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" }
      );
      if (!response.ok) {
        throw new Error("Could not load archive");
      }
      return schema.parse(await response.json());
    },
  });
  const restore = useMutation({
    mutationFn: async ({
      kind,
      id,
    }: {
      kind: "cards" | "lists";
      id: string;
    }) => {
      const token = await getToken();
      if (!token) {
        throw new Error("Sign in required");
      }
      const patch = kind === "cards" ? updateCardClient : patchListClient;
      return patch(id, { closed: false }, token);
    },
    onSuccess: async () => {
      await Promise.all([
        client.invalidateQueries({ queryKey }),
        client.invalidateQueries({ queryKey: ["board", "detail"] }),
      ]);
      toast.success("Restored to board");
    },
    onError: () => toast.error("Unable to restore. Try again."),
  });
  return (
    <>
      <Button
        aria-expanded={open}
        className="h-auto justify-start px-2 py-2 font-normal"
        onClick={() => setOpen(!open)}
        type="button"
        variant="ghost"
      >
        <Archive aria-hidden className="size-4" />
        Archived items
      </Button>
      {open ? (
        <div className="max-h-[min(40vh,18rem)] overflow-y-auto px-2 text-sm">
          {isPending ? <p>Loading archive…</p> : null}
          {isError ? <p role="alert">Could not load the archive.</p> : null}
          {data?.lists.length === 0 && data.cards.length === 0 ? (
            <p>No archived items.</p>
          ) : null}
          {(["lists", "cards"] as const).map((kind) =>
            data?.[kind].map((entry) => (
              <div
                className="flex items-center justify-between gap-2 py-1"
                key={entry.id}
              >
                <span className="min-w-0 wrap-anywhere">
                  {kind === "lists" ? "List" : "Card"} · {entry.name}
                </span>
                <Button
                  aria-label={`Restore ${entry.name}`}
                  disabled={restore.isPending}
                  onClick={() => restore.mutate({ kind, id: entry.id })}
                  size="sm"
                  variant="secondary"
                >
                  Restore
                </Button>
              </div>
            ))
          )}
        </div>
      ) : null}
    </>
  );
}
