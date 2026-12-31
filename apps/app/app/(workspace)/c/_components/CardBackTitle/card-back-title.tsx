"use client";

import { Checkbox } from "@repo/design-system/components/ui/checkbox";
import { DialogTitle } from "@repo/design-system/components/ui/dialog";
import { cn } from "@repo/design-system/lib/utils";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { updateCardClient } from "@/lib/api/cards/update-card-client";
import { useAuth } from "@/lib/auth/client";
import { toast } from "@/lib/toast";
import { syncBoardCard } from "@/queries/board-detail-query";

export type CardBackTitleProps = {
  title: string;
  mode: "modal" | "page";
  cardId: string;

  completed: boolean;
  onCompletedChange: (completed: boolean) => void;
};

function focusTitle(el: HTMLInputElement | null) {
  el?.focus();
  el?.select();
}

const titleClass = "font-semibold text-2xl leading-none tracking-tight";

const checkboxClassName =
  "size-5 shrink-0 rounded-full border-white/35 bg-transparent data-[state=checked]:border-emerald-500 data-[state=checked]:bg-emerald-600 [&_[data-slot=checkbox-indicator]_svg]:size-[18px]";

export function CardBackTitle({
  title,
  mode,
  cardId,

  completed,
  onCompletedChange,
}: CardBackTitleProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { getToken } = useAuth();

  const [draft, setDraft] = useState<string | null>(null);
  const [display, setDisplay] = useState(title);
  useEffect(() => setDisplay(title), [title]);
  const rename = useMutation({
    mutationFn: async (name: string) => {
      const token = await getToken();
      if (!token) {
        throw new Error("Not authenticated");
      }
      const result = await updateCardClient(cardId, { name }, token);
      return result &&
        typeof result === "object" &&
        "name" in result &&
        typeof result.name === "string"
        ? result.name
        : name;
    },
    onSuccess: (name) => {
      setDisplay(name);
      setDraft(null);
      syncBoardCard(queryClient, cardId, { name });
      router.refresh();
    },
    onError: () => toast.error("Could not update card title. Try again."),
  });

  const saveMutation = useMutation({
    mutationFn: async (nextCompleted: boolean) => {
      const token = await getToken();
      if (!token) {
        throw new Error("Not authenticated");
      }
      return updateCardClient(cardId, { completed: nextCompleted }, token);
    },
    onSuccess: (data, nextCompleted) => {
      const record = data as Record<string, unknown>;
      if (typeof record.completed === "boolean") {
        onCompletedChange(record.completed);
      } else {
        onCompletedChange(nextCompleted);
      }
      syncBoardCard(queryClient, cardId, {
        completed:
          typeof record.completed === "boolean"
            ? record.completed
            : nextCompleted,
      });
      router.refresh();
    },
  });

  const handleCheckedChange = (value: boolean | "indeterminate") => {
    if (value === "indeterminate") {
      return;
    }
    const next = value === true;
    const previousCompleted = completed;
    onCompletedChange(next);
    saveMutation.mutate(next, {
      onError: () => {
        onCompletedChange(previousCompleted);
        toast.error("Could not update card");
      },
    });
  };

  const heading =
    draft !== null ? (
      display
    ) : (
      <button
        aria-label={`Edit title: ${display}`}
        className="w-full wrap-anywhere text-left hover:underline"
        onClick={() => setDraft(display)}
        type="button"
      >
        {display}
      </button>
    );
  const titleVisualClass = cn(
    draft !== null && "sr-only",
    titleClass,
    completed && "text-zinc-400 decoration-zinc-500"
  );

  return (
    <div className="mb-6 flex items-start gap-3">
      <span
        className="mt-1 shrink-0"
        onPointerDown={(event) => event.stopPropagation()}
      >
        <Checkbox
          aria-label={completed ? "Mark card incomplete" : "Mark card complete"}
          checked={completed}
          className={checkboxClassName}
          disabled={saveMutation.isPending}
          onCheckedChange={handleCheckedChange}
        />
      </span>
      <div className="min-w-0 flex-1 pt-0.5">
        {mode === "modal" ? (
          <DialogTitle className={titleVisualClass}>{heading}</DialogTitle>
        ) : (
          <h1 className={titleVisualClass}>{heading}</h1>
        )}
        {draft !== null ? (
          <form
            className="space-y-2"
            onSubmit={(e) => {
              e.preventDefault();
              const name = draft.trim();
              if (!name || rename.isPending) {
                return;
              }
              if (name === display) {
                setDraft(null);
              } else {
                rename.mutate(name);
              }
            }}
          >
            <input
              aria-label="Card title"
              className="w-full rounded bg-zinc-800 p-2 font-semibold"
              disabled={rename.isPending}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  e.preventDefault();
                  e.stopPropagation();
                  setDraft(null);
                }
              }}
              ref={focusTitle}
              value={draft}
            />
            <button
              className="mr-3 rounded bg-blue-500 px-3 py-1 text-white disabled:opacity-50"
              disabled={rename.isPending || !draft.trim()}
              type="submit"
            >
              Save
            </button>
            <button
              disabled={rename.isPending}
              onClick={() => setDraft(null)}
              type="button"
            >
              Cancel
            </button>
          </form>
        ) : null}
      </div>
    </div>
  );
}
