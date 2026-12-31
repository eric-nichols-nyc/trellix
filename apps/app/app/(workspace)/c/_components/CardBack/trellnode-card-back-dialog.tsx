"use client";

import {
  Dialog,
  DialogContent,
} from "@repo/design-system/components/ui/dialog";
import { cn } from "@repo/design-system/lib/utils";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

import type { CardRouteBoardList } from "@/lib/api/cards/load-card-route";
import type { BoardCard } from "@/types/board-detail";

import { CardBackPanel } from "../CardBackPanel/card-back-panel";

type CardRouteDetailProps = {
  boardLists: CardRouteBoardList[];
  boardName: string;
  boardRouteKey: string;
  card: BoardCard;
  listName: string;
  mode: "modal" | "page";
};

export function TrellnodeCardBackDialog({
  boardLists,
  boardName,
  boardRouteKey,
  card,
  listName,
  mode,
}: CardRouteDetailProps) {
  const router = useRouter();
  const opener = useRef<HTMLElement | null>(null);
  const [commentsPanelOpen, setCommentsPanelOpen] = useState(false);

  // biome-ignore lint/correctness/useExhaustiveDependencies: close comments when switching cards.
  useEffect(() => {
    setCommentsPanelOpen(false);
  }, [card.id]);

  const handleClose = useCallback(() => {
    router.back();
  }, [router]);

  const cardShellWidthClass = commentsPanelOpen
    ? "w-[min(100%,992px)] max-w-[992px]! sm:max-w-[992px]!"
    : "w-[min(100%,585px)] max-w-[585px]! sm:max-w-[585px]!";

  if (mode === "modal") {
    return (
      <Dialog
        onOpenChange={(open) => {
          if (!open) {
            handleClose();
          }
        }}
        open
      >
        <DialogContent
          aria-describedby={undefined}
          className={cn(
            // Keep fixed attachment and cover panels positioned relative to the viewport.
            "top-[50px] max-h-[calc(100vh-50px-1rem)] left-0 right-0 mx-auto translate-none! gap-0 overflow-y-auto border-zinc-800 bg-transparent p-0 text-zinc-100 shadow-none transition-none duration-0 data-[state=open]:animate-none data-[state=closed]:animate-none",
            cardShellWidthClass
          )}
          onCloseAutoFocus={(event) => {
            if (opener.current?.isConnected) {
              event.preventDefault();
              opener.current.focus({ preventScroll: true });
            }
          }}
          onOpenAutoFocus={() => {
            // A route opens this dialog, so Radix has no DialogTrigger to restore.
            const active = document.activeElement;
            opener.current = active instanceof HTMLElement ? active : null;
          }}
          showCloseButton={false}
        >
          <CardBackPanel
            boardLists={boardLists}
            boardName={boardName}
            boardRouteKey={boardRouteKey}
            card={card}
            commentsPanelOpen={commentsPanelOpen}
            listName={listName}
            mode="modal"
            onCommentsPanelOpenChange={setCommentsPanelOpen}
            onRequestClose={handleClose}
          />
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-auto bg-background">
      <div
        className={cn(
          "mx-auto flex w-full flex-col gap-4 px-4 py-8",
          cardShellWidthClass
        )}
      >
        <CardBackPanel
          boardLists={boardLists}
          boardName={boardName}
          boardRouteKey={boardRouteKey}
          card={card}
          commentsPanelOpen={commentsPanelOpen}
          listName={listName}
          mode="page"
          onCommentsPanelOpenChange={setCommentsPanelOpen}
          onRequestClose={handleClose}
        />
      </div>
    </div>
  );
}
