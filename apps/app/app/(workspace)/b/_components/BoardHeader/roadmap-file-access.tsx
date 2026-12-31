"use client";

import { Button } from "@repo/design-system/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
  DialogTrigger,
} from "@repo/design-system/components/ui/dialog";
import { useQueryClient } from "@tanstack/react-query";
import { LockKeyhole, RefreshCw } from "lucide-react";
import { useRouter } from "next/navigation";
import { type MouseEvent, useRef, useState } from "react";
import { chooseLocalRoadmap } from "@/lib/roadmaps/local-roadmap";
import { parseRoadmap } from "@/lib/roadmaps/parse-roadmap";
import { restoreAccess, revision } from "@/lib/roadmaps/roadmap-access";
import { syncFromFile, syncSummary } from "@/lib/roadmaps/sync-roadmap";
import { toast } from "@/lib/toast";
import type { BoardDetail } from "@/types/board-detail";
import {
  useRoadmapOrigin,
  useRoadmapTrial,
} from "../../../_components/workspace-shell-context";

type Props = {
  ownerId: string;
  workspaceId: string;
  boardId: string;
  roadmap: NonNullable<BoardDetail["roadmap"]>;
};

export function RoadmapFileAccess({
  ownerId,
  workspaceId,
  boardId,
  roadmap,
}: Props) {
  const origin = useRoadmapOrigin();
  const trial = useRoadmapTrial();
  const [open, setOpen] = useState(false);
  const syncTrigger = useRef<HTMLButtonElement | null>(null);
  const [syncing, setSyncing] = useState(false);
  const router = useRouter();
  const client = useQueryClient();
  const [choice, setChoice] = useState<{
    handle: FileSystemFileHandle;
    title: string;
    changed: boolean;
  }>();
  const [problem, setProblem] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function sync(event: MouseEvent<HTMLButtonElement>) {
    if (!(trial && origin) || syncing) {
      return;
    }
    syncTrigger.current = event.currentTarget;
    const id = `roadmap-sync-${boardId}`;
    toast.dismiss(id);
    setSyncing(true);
    try {
      const result = await syncFromFile(
        origin,
        { ownerId, workspaceId, boardId },
        roadmap
      );
      if (result.status === "restore") {
        setMessage(
          "Trellix couldn’t read the saved file. Choose the original roadmap and confirm it, then click Sync Roadmap again."
        );
        setOpen(true);
        return;
      }
      // Both the short link and UUID can have their own cached copy.
      try {
        await client.invalidateQueries(
          {
            queryKey: ["board", "detail"],
            predicate: ({ state: { data } }) =>
              !!data &&
              typeof data === "object" &&
              "id" in data &&
              data.id === boardId,
          },
          { throwOnError: true }
        );
        router.refresh();
      } catch {
        toast.error("Sync saved. Reload the board to see the changes.", { id });
        return;
      }
      toast.success(syncSummary(result), { id });
    } catch (error) {
      setProblem(
        error instanceof Error && !(error instanceof TypeError)
          ? error.message
          : "Could not confirm sync. Check the local API, reload the board and retry."
      );
      setOpen(true);
    } finally {
      setSyncing(false);
    }
  }

  async function select() {
    setMessage("");
    setBusy(true);
    try {
      const file = await chooseLocalRoadmap(origin);
      if (file.status === "cancelled") {
        return;
      }
      if (
        file.status !== "ready" ||
        !file.handle ||
        file.name !== roadmap.filename
      ) {
        setMessage(
          `Choose the original ${roadmap.filename} with read permission.`
        );
        return;
      }
      const result = parseRoadmap(file.bytes, { strict: true });
      if ("error" in result) {
        setMessage(result.error);
        return;
      }
      setChoice({
        handle: file.handle,
        title: result.roadmap.title,
        changed: (await revision(file.bytes)) !== roadmap.revision,
      });
    } finally {
      setBusy(false);
    }
  }

  async function confirm() {
    if (!choice) {
      return;
    }
    setBusy(true);
    try {
      await restoreAccess({
        ownerId,
        workspaceId,
        boardId,
        handle: choice.handle,
      });
      setMessage(
        trial
          ? "File access restored. The board is unchanged. Click Sync Roadmap to update it."
          : "File access restored. The saved board is unchanged."
      );
    } catch (e) {
      setMessage(
        e instanceof Error && !(e instanceof DOMException)
          ? e.message
          : "Could not remember this file. Check browser storage and try again."
      );
    } finally {
      setChoice(undefined);
      setBusy(false);
    }
  }

  const restore = choice ? confirm : select;
  // Keep the trigger and its portalled dialog linked across streamed renders.
  const dialogId = open ? `roadmap-access-${boardId}` : undefined;
  return (
    <>
      <Dialog
        onOpenChange={(next) => {
          if (busy) {
            return;
          }
          if (next) {
            syncTrigger.current = null;
          }
          setOpen(next);
          setProblem("");
          setChoice(undefined);
          setMessage("");
        }}
        open={open}
      >
        <DialogTrigger asChild>
          <Button
            aria-controls={dialogId}
            className="min-w-0 max-w-[60%] text-white sm:max-w-[38%] hover:bg-white/15 hover:text-white"
            disabled={syncing}
            size="sm"
            title={roadmap.filename}
            variant="ghost"
          >
            <LockKeyhole aria-hidden />
            <span className="truncate">{roadmap.filename}</span>
            <span className="text-xs">Read-only</span>
          </Button>
        </DialogTrigger>
        <DialogContent
          className="dark bg-card text-card-foreground"
          id={dialogId}
          onCloseAutoFocus={(event) => {
            // Sync errors share the file dialog but have a different opener.
            if (syncTrigger.current) {
              event.preventDefault();
              syncTrigger.current.focus();
            }
          }}
          showCloseButton={false}
        >
          <DialogTitle className="wrap-anywhere">
            {problem ? "Sync stopped" : roadmap.filename}
          </DialogTitle>
          <DialogDescription className="wrap-anywhere">
            {problem || (
              <>
                Edit lists, cards and tasks in the Markdown file. You can still
                rename this board, change its appearance, comment and add
                attachments.
                {origin !== undefined &&
                  " Restoring file access won’t update the board."}
              </>
            )}
          </DialogDescription>
          {!!roadmap.syncedAt && (
            <p className="text-sm">
              Last synced {new Date(roadmap.syncedAt).toLocaleString()}
            </p>
          )}
          {choice !== undefined && (
            <p className="wrap-anywhere text-sm">
              {choice.title} ·{" "}
              {choice.changed
                ? "Contents have changed."
                : "Contents match the saved revision."}{" "}
              Confirm this is the original file.
            </p>
          )}
          {message.length > 0 && <output className="text-sm">{message}</output>}
          <DialogFooter>
            <DialogClose asChild>
              <Button disabled={busy} variant="outline">
                Close
              </Button>
            </DialogClose>
            {!problem && origin !== undefined && (
              <Button disabled={busy} onClick={restore}>
                {choice ? "Confirm original file" : "Restore file access"}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {trial === true && origin !== undefined && (
        <div className="flex min-w-0 flex-col items-start gap-0.5 max-sm:order-last max-sm:w-full max-sm:flex-row max-sm:items-center max-sm:gap-3">
          <Button
            aria-busy={syncing}
            disabled={syncing}
            onClick={sync}
            size="sm"
            variant="secondary"
          >
            <RefreshCw
              aria-hidden
              className={syncing ? "motion-safe:animate-spin" : ""}
            />
            {syncing ? "Syncing…" : "Sync Roadmap"}
          </Button>
          <span aria-live="polite" className="text-xs text-white/90">
            {roadmap.syncedAt ? (
              <time dateTime={roadmap.syncedAt} suppressHydrationWarning>
                Synced{" "}
                {new Date(roadmap.syncedAt).toLocaleString(undefined, {
                  month: "short",
                  day: "numeric",
                  hour: "numeric",
                  minute: "2-digit",
                })}
              </time>
            ) : (
              "Not synced yet"
            )}
          </span>
        </div>
      )}
    </>
  );
}
