"use client";

import { Button } from "@repo/design-system/components/ui/button";
import { cn } from "@repo/design-system/lib/utils";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  type BoardBackgroundStyleSource,
  getBoardBackgroundStyle,
} from "@/lib/board/get-board-background-style";
import { toast } from "@/lib/toast";
import { useUpdateBoard } from "@/queries/use-update-board";
import { BackgroundColorPicker } from "../../../w/_components/create-board-popover/background-color-picker";

const menuButtonClass = cn(
  "h-auto w-full justify-start gap-2 rounded-sm px-2 py-2 font-normal",
  "text-white/90 hover:bg-white/10 hover:text-white"
);

export type ChangeBackgroundMenuButtonProps = {
  boardId: string;
  boardKey: string;
  boardBackground: BoardBackgroundStyleSource;
  className?: string;
};

export function ChangeBackgroundMenuButton({
  boardId,
  boardKey,
  boardBackground,
  className,
}: ChangeBackgroundMenuButtonProps) {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const update = useUpdateBoard();
  return (
    <>
      <Button
        aria-expanded={open}
        className={cn(menuButtonClass, className)}
        onClick={() => setOpen(!open)}
        type="button"
        variant="ghost"
      >
        <span
          aria-hidden
          className="size-7 shrink-0 rounded border border-white/20 bg-center bg-cover bg-no-repeat shadow-inner ring-1 ring-black/20"
          style={getBoardBackgroundStyle(boardBackground)}
        />
        Change background
      </Button>
      {open === true && (
        <fieldset className="px-2 py-1" disabled={update.isPending}>
          <legend className="sr-only">Board background</legend>
          <BackgroundColorPicker
            onChange={(backgroundColor) => {
              update.mutate(
                {
                  boardId,
                  boardKey,
                  updates: { backgroundColor, backgroundImage: null },
                },
                {
                  onSuccess: () => router.refresh(),
                  onError: () =>
                    toast.error("Could not change the background. Try again."),
                }
              );
            }}
            value={
              boardBackground.backgroundImage
                ? null
                : boardBackground.backgroundColor
            }
          />
        </fieldset>
      )}
    </>
  );
}
