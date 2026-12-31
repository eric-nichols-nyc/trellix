"use client";

import { Button } from "@repo/design-system/components/ui/button";
import { Progress } from "@repo/design-system/components/ui/progress";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CheckSquare, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { RoadmapTasks } from "@/components/roadmap-tasks";
import {
  type ChecklistChange,
  saveChecklist,
} from "@/lib/api/cards/checklist-client";
import { useAuth } from "@/lib/auth/client";
import { toast } from "@/lib/toast";
import { syncBoardCard } from "@/queries/board-detail-query";
import type { BoardCard, BoardChecklist } from "@/types/board-detail";

type Saved = Awaited<ReturnType<typeof saveChecklist>>;

function applyChange(groups: BoardChecklist[], result: Saved) {
  if (result.type === "group") {
    return [...groups, result.group];
  }
  return groups.map((group) => {
    if (result.type === "delete") {
      return {
        ...group,
        items: group.items.filter((row) => row.id !== result.id),
      };
    }
    const item = result.item;
    if (item.checklistId !== group.id) {
      return group;
    }
    return {
      ...group,
      items: [...group.items.filter((row) => row.id !== item.id), item],
    };
  });
}

function byPosition(a: { pos: number }, b: { pos: number }) {
  return a.pos - b.pos;
}

export function CardBackChecklist({ card }: { card: BoardCard }) {
  const client = useQueryClient();
  const { getToken } = useAuth();
  const router = useRouter();
  const [saved, setSaved] = useState<{
    source: BoardChecklist[];
    groups: BoardChecklist[];
  }>();
  const groups =
    saved?.source === card.checklists ? saved.groups : card.checklists;
  const mutation = useMutation({
    mutationFn: async (change: ChecklistChange) => {
      const token = await getToken();
      if (!token) {
        throw new Error("Sign in required");
      }
      return saveChecklist(change, token);
    },
    onSuccess: (result) => {
      const checklists = applyChange(groups, result);
      setSaved({ source: card.checklists, groups: checklists });
      syncBoardCard(client, card.id, { checklists });
      router.refresh();
    },
    onError: () => {
      toast.error("Could not save the checklist. Try again.");
    },
  });
  const pending = mutation.isPending ? mutation.variables : undefined;
  return (
    <div className="space-y-6">
      {[...groups].sort(byPosition).map((group) => (
        <ChecklistGroup
          checklist={group}
          key={group.id}
          pending={pending}
          readOnly={card.roadmapReadOnly}
          save={mutation.mutate}
        />
      ))}
      {!card.roadmapReadOnly && (
        <AddForm
          disabled={mutation.isPending}
          label="Add checklist"
          name="Checklist name"
          submit={(name, done) =>
            mutation.mutate(
              { type: "group", cardId: card.id, name },
              { onSuccess: done }
            )
          }
        />
      )}
    </div>
  );
}

function ChecklistGroup({
  readOnly,
  checklist,
  pending,
  save,
}: {
  readOnly?: boolean;
  checklist: BoardChecklist;
  pending?: ChecklistChange;
  save: (change: ChecklistChange, options?: { onSuccess: () => void }) => void;
}) {
  const headingId = useId();
  const items = [...checklist.items].sort(byPosition);
  const checked = (item: BoardChecklist["items"][number]) =>
    pending?.type === "toggle" && pending.id === item.id
      ? pending.completed
      : item.completed;
  const completed = items.filter(checked).length;
  const progress = items.length
    ? Math.round((100 * completed) / items.length)
    : 0;
  return (
    <section aria-labelledby={headingId}>
      <h2
        className="mb-3 flex items-start gap-2 font-semibold text-zinc-100"
        id={headingId}
      >
        <CheckSquare
          aria-hidden
          className="mt-0.5 size-5 shrink-0 text-zinc-400"
        />
        <span className="wrap-anywhere">{checklist.name}</span>
      </h2>
      {items.length === 0 ? (
        <p className="mb-2 text-sm text-zinc-400">No items yet</p>
      ) : (
        <div className="mb-3 flex items-center gap-3">
          <span className="text-sm text-zinc-400 tabular-nums">
            {progress}%
          </span>
          <Progress
            aria-label={`${checklist.name} progress`}
            aria-valuenow={progress}
            aria-valuetext={`${completed} of ${items.length} complete`}
            className="h-2 flex-1 bg-zinc-700 [&_[data-slot=progress-indicator]]:bg-[var(--app-blue-accent)]"
            value={progress}
          />
        </div>
      )}
      {readOnly || items.some((item) => item.roadmapDepth !== undefined) ? (
        <RoadmapTasks
          rows={items.map((item) => ({
            id: item.id,
            depth: item.roadmapDepth ?? 0,
            label: item.name,
            content: (
              <label className="flex items-start gap-3 py-1">
                <input
                  checked={item.completed}
                  className="mt-0.5 size-5 shrink-0 accent-green-500"
                  disabled
                  type="checkbox"
                />
                <span className="wrap-anywhere">{item.name}</span>
              </label>
            ),
          }))}
        />
      ) : (
        items.map((item) => (
          <div className="flex items-start gap-2" key={item.id}>
            <label className="flex min-w-0 flex-1 cursor-pointer items-start gap-3 py-1">
              <input
                checked={checked(item)}
                className="mt-0.5 size-5 shrink-0 cursor-pointer accent-green-500"
                disabled={!!pending}
                onChange={() =>
                  save({
                    type: "toggle",
                    id: item.id,
                    completed: !item.completed,
                  })
                }
                type="checkbox"
              />
              <span
                className={
                  checked(item)
                    ? "wrap-anywhere text-zinc-400 line-through"
                    : "wrap-anywhere text-zinc-200"
                }
              >
                {item.name}
              </span>
            </label>
            <Button
              aria-label={`Delete ${item.name}`}
              disabled={!!pending}
              onClick={() => save({ type: "delete", id: item.id })}
              size="icon-sm"
              type="button"
              variant="ghost"
            >
              <X aria-hidden className="size-4" />
            </Button>
          </div>
        ))
      )}
      {!readOnly && (
        <AddForm
          disabled={!!pending}
          label="Add an item"
          name={`New item for ${checklist.name}`}
          submit={(name, done) =>
            save(
              { type: "add", checklistId: checklist.id, name },
              { onSuccess: done }
            )
          }
        />
      )}
    </section>
  );
}

function AddForm({
  disabled,
  label,
  name,
  submit,
}: {
  disabled: boolean;
  label: string;
  name: string;
  submit: (value: string, done: () => void) => void;
}) {
  const [open, setOpen] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (open) {
      input.current?.focus();
    }
  }, [open]);
  function close() {
    setOpen(false);
    requestAnimationFrame(() => trigger.current?.focus());
  }
  if (!open) {
    return (
      <Button
        className="mt-2 border-zinc-700 bg-transparent text-zinc-300"
        disabled={disabled}
        onClick={() => setOpen(true)}
        ref={trigger}
        size="sm"
        type="button"
        variant="outline"
      >
        {label}
      </Button>
    );
  }
  return (
    <form
      className="mt-3 space-y-2"
      onSubmit={(event) => {
        event.preventDefault();
        const value = input.current?.value.trim() ?? "";
        if (value.length > 0 && !disabled) {
          submit(value, close);
        }
      }}
    >
      <input
        aria-label={name}
        className="w-full rounded-md border border-zinc-700 bg-zinc-800 px-3 py-2 text-zinc-200"
        disabled={disabled}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.preventDefault();
            event.stopPropagation();
            close();
          }
        }}
        placeholder={name}
        ref={input}
        required
        type="text"
      />
      <div className="flex gap-2">
        <Button disabled={disabled} size="sm" type="submit">
          Add
        </Button>
        <Button
          disabled={disabled}
          onClick={close}
          size="sm"
          type="button"
          variant="ghost"
        >
          Cancel
        </Button>
      </div>
    </form>
  );
}
