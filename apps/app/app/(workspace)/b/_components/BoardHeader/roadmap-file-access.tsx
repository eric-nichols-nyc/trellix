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
import { LockKeyhole } from "lucide-react";
import { useState } from "react";
import { chooseLocalRoadmap } from "@/lib/roadmaps/local-roadmap";
import { parseRoadmap } from "@/lib/roadmaps/parse-roadmap";
import { restoreAccess, revision } from "@/lib/roadmaps/roadmap-access";
import type { BoardDetail } from "@/types/board-detail";
import { useRoadmapOrigin } from "../../../_components/workspace-shell-context";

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
  const [choice, setChoice] = useState<{
    handle: FileSystemFileHandle;
    title: string;
    changed: boolean;
  }>();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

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
      setMessage("File access restored. The saved board is unchanged.");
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
  return (
    <Dialog
      onOpenChange={() => {
        setChoice(undefined);
        setMessage("");
      }}
    >
      <DialogTrigger asChild>
        <Button
          className="min-w-0 max-w-[60%] text-white sm:max-w-[38%] hover:bg-white/15 hover:text-white"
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
        showCloseButton={false}
      >
        <DialogTitle className="wrap-anywhere">{roadmap.filename}</DialogTitle>
        <DialogDescription>
          Edit lists, cards and tasks in the Markdown file. You can still rename
          this board, change its appearance, comment and add attachments.
          {origin !== undefined &&
            " Restoring file access won’t update the board."}
        </DialogDescription>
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
          {origin !== undefined && (
            <Button disabled={busy} onClick={restore}>
              {choice ? "Confirm original file" : "Restore file access"}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
