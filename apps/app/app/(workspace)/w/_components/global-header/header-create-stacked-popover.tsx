"use client";

/**
 * Workspace header “Create” entry: {@link Popover} with a root menu, then stacked screens
 * (`create-board` | `template`) via {@link StackedPopoverProvider}. Opening the popover bumps
 * `menuGeneration` so the stack resets to the menu each time. Surfaces use
 * `--card-back-actions-menu-bg` from `app/styles.css`; drop shadow is on {@link PopoverContent}.
 */

import { Button } from "@repo/design-system/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@repo/design-system/components/ui/popover";
import { cn } from "@repo/design-system/lib/utils";
import { useQuery } from "@tanstack/react-query";
import { FileText, Kanban, LayoutTemplate, Sparkles } from "lucide-react";
import { type ComponentProps, useCallback, useRef, useState } from "react";
import {
  StackedPopoverHeader,
  StackedPopoverProvider,
  StackedPopoverRoot,
  StackedPopoverScreen,
  useStackedPopover,
} from "@/components/stacked-popover/stacked-popover";
import { planningAvailability } from "@/lib/api/planning";
import { useAuth } from "@/lib/auth/client";
import { PlanningDialog } from "../../../_components/planning/planning-dialog";
import {
  useRoadmapOrigin,
  useWorkspaceShellWorkspaces,
} from "../../../_components/workspace-shell-context";
import { CreateNewBoard } from "../create-board-popover/create-new-board";
import { TemplateGallery } from "../TemplateGallery/template-gallery";

type HeaderCreateStackedPopoverProps = {
  /** Merged onto the Create trigger {@link Button} (e.g. layout). */
  className?: string;
  /** Disables the Create trigger; wins over `triggerProps.disabled` when set. */
  disabled?: boolean;
  /** When true, the “Start with a template” row is non-interactive. */
  templateDisabled?: boolean;
  /** Extra props for the trigger; must not set `children`, `type`, or `variant`. */
  triggerProps?: { "data-testid"?: string } & Omit<
    ComponentProps<typeof Button>,
    "children" | "type" | "variant"
  >;
  /** Passed through to the create-board form; null blocks submit until a workspace exists. */
  readonly workspaceId: string | null;
  /** Trigger label text; defaults to "Create". */
  triggerLabel?: string;
  /** Opens directly to a stacked screen when set. */
  initialScreen?: "create-board" | "template";
  /** Optional placement overrides for the popover content. */
  popoverContentProps?: Pick<
    ComponentProps<typeof PopoverContent>,
    "side" | "align" | "sideOffset" | "alignOffset"
  >;
};

/** Stacked screen `create-board`: {@link CreateNewBoard}. */
function HeaderCreateBoardScreen({
  onBoardCreated,
  onClosePopover,
  workspaceId,
}: {
  onBoardCreated: () => void;
  onClosePopover: () => void;
  workspaceId: string | null;
}) {
  return (
    <>
      <StackedPopoverHeader
        className="bg-(--card-back-actions-menu-bg)"
        onClose={onClosePopover}
        title="Create Board"
      />
      <CreateNewBoard onCreated={onBoardCreated} workspaceId={workspaceId} />
    </>
  );
}

/**
 * Root menu: pushes `create-board` or `template` onto the stacked popover.
 * @param templateDisabled - Disables the template row (see {@link HeaderCreateStackedPopoverProps.templateDisabled}).
 */
function CreationMethods({
  plan,
  templateDisabled = false,
}: {
  templateDisabled?: boolean;
  plan?: (options: { direct: boolean; search: boolean }) => void;
}) {
  const { getToken, isSignedIn } = useAuth();
  const { data: ai, isLoading } = useQuery({
    queryKey: ["planning-availability"],
    queryFn: async () => planningAvailability(await getToken()),
    enabled: isSignedIn,
    staleTime: 60_000,
    retry: false,
  });
  let aiHint = ai?.enabled
    ? "Describe your project to generate a board."
    : "AI board creation is unavailable for this account.";
  if (isLoading) {
    aiHint = "Checking availability…";
  }
  const { push } = useStackedPopover();
  const origin = useRoadmapOrigin();
  const available = Boolean(
    origin &&
      typeof window !== "undefined" &&
      window.location.origin === origin &&
      window.isSecureContext &&
      window.top === window
  );

  return (
    <div className="flex flex-col gap-0.5 bg-(--card-back-actions-menu-bg) p-1.5">
      <Button
        className="h-auto w-full items-start justify-start gap-3 whitespace-normal rounded-md p-3 text-left font-normal hover:bg-accent/60 focus-visible:ring-2 focus-visible:ring-sky-500/80"
        onClick={() => push("create-board")}
        type="button"
        variant="ghost"
      >
        <Kanban
          aria-hidden
          className="mt-0.5 size-6 shrink-0 text-foreground"
          strokeWidth={1.5}
        />
        <span className="min-w-0 flex-1 text-left">
          <span className="block font-semibold text-foreground text-sm">
            Create board
          </span>
          <span className="mt-1 block wrap-break-word text-muted-foreground text-xs leading-snug">
            Start with a blank board and add lists and cards.
          </span>
        </span>
      </Button>
      <Button
        className="h-auto w-full items-start justify-start gap-3 whitespace-normal rounded-md p-3 text-left font-normal hover:bg-accent/60 focus-visible:ring-2 focus-visible:ring-sky-500/80 disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:bg-transparent"
        disabled={templateDisabled}
        onClick={() => push("template")}
        type="button"
        variant="ghost"
      >
        <LayoutTemplate
          aria-hidden
          className="mt-0.5 size-6 shrink-0 text-foreground"
          strokeWidth={1.5}
        />
        <span className="min-w-0 flex-1 text-left">
          <span className="block font-semibold text-foreground text-sm">
            Start with a template
          </span>
          <span className="mt-1 block wrap-break-word text-muted-foreground text-xs leading-snug">
            Get started faster with a board template.
          </span>
        </span>
      </Button>
      <Button
        className="h-auto w-full items-start justify-start gap-3 whitespace-normal p-3 text-left"
        disabled={!available}
        onClick={() => window.location.assign("/roadmap-file")}
        type="button"
        variant="ghost"
      >
        <FileText aria-hidden className="size-6 shrink-0" />
        <span className="min-w-0 flex-1">
          Use Markdown roadmap
          <span className="mt-1 block font-normal text-muted-foreground text-xs">
            {available
              ? "Preview a file or paste Markdown to create a board."
              : "Preview requires a configured local app."}
          </span>
        </span>
      </Button>
      <Button
        className="h-auto w-full items-start justify-start gap-3 whitespace-normal p-3 text-left"
        disabled={ai?.enabled !== true || plan === undefined}
        onClick={() =>
          ai !== undefined && plan?.({ direct: ai.direct, search: ai.search })
        }
        type="button"
        variant="ghost"
      >
        <Sparkles aria-hidden className="size-6 shrink-0" />
        <span className="min-w-0 flex-1">
          Plan with AI
          <span className="mt-1 block font-normal text-muted-foreground text-xs">
            {aiHint}
          </span>
        </span>
      </Button>
    </div>
  );
}

/**
 * Header “Create” control: menu → create board flow or template placeholder.
 *
 * @param workspaceId - Required for board creation; form gates submit when missing.
 */
export function HeaderCreateStackedPopover({
  className,
  disabled,
  templateDisabled = false,
  triggerProps,
  workspaceId,
  triggerLabel = "Create",
  initialScreen,
  popoverContentProps,
}: HeaderCreateStackedPopoverProps) {
  const {
    className: triggerClassName,
    disabled: triggerDisabled,
    ...restTrigger
  } = triggerProps ?? {};

  const isDisabled = disabled ?? triggerDisabled;

  const workspaces = useWorkspaceShellWorkspaces();
  const [selected, setSelected] = useState<string | null>(null);
  const target = selected ?? workspaceId;
  const trigger = useRef<HTMLButtonElement>(null);
  const [planning, setPlanning] = useState<{
    workspaceId: string;
    direct: boolean;
    search: boolean;
  }>();
  const [open, setOpen] = useState(false);
  const [menuGeneration, setMenuGeneration] = useState(0);

  const handleOpenChange = useCallback((next: boolean) => {
    setOpen(next);
    setSelected(null);
    if (next) {
      setMenuGeneration((g) => g + 1);
    }
  }, []);

  const handleBoardCreated = useCallback(() => {
    setOpen(false);
  }, []);

  const openPlanner = target
    ? (options: { direct: boolean; search: boolean }) => {
        setPlanning({ workspaceId: target, ...options });
        handleOpenChange(false);
      }
    : undefined;
  return (
    <>
      {planning !== undefined && (
        <PlanningDialog
          {...planning}
          close={() => setPlanning(undefined)}
          restoreFocus={() => trigger.current?.focus()}
          workspaceName={
            workspaces.find((ws) => ws.id === planning.workspaceId)?.name ??
            "Workspace"
          }
        />
      )}
      <Popover onOpenChange={handleOpenChange} open={open}>
        <PopoverTrigger asChild>
          <Button
            className={cn(className, triggerClassName)}
            disabled={isDisabled}
            ref={trigger}
            type="button"
            variant="default"
            {...restTrigger}
          >
            {triggerLabel}
          </Button>
        </PopoverTrigger>
        <PopoverContent
          align={popoverContentProps?.align ?? "end"}
          alignOffset={popoverContentProps?.alignOffset}
          className="max-h-[min(90dvh,720px)] w-[min(calc(100vw-2rem),22rem)] overflow-y-auto p-0 shadow-2xl ring-1 ring-black/25"
          onCloseAutoFocus={(event) => {
            if (planning) {
              event.preventDefault();
            }
          }}
          side={popoverContentProps?.side}
          sideOffset={popoverContentProps?.sideOffset}
        >
          {workspaces.length > 0 && (
            <label className="block bg-(--card-back-actions-menu-bg) px-4 pt-3 text-muted-foreground text-xs">
              Destination workspace
              <select
                className="mt-1 block w-full rounded-md border bg-background p-2 text-foreground text-sm"
                onChange={(e) => setSelected(e.target.value)}
                value={target ?? ""}
              >
                {!target && (
                  <option disabled value="">
                    Select a workspace
                  </option>
                )}
                {workspaces.map((ws) => (
                  <option key={ws.id} value={ws.id}>
                    {ws.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          <StackedPopoverProvider
            initialStack={initialScreen === undefined ? [] : [initialScreen]}
            key={menuGeneration}
          >
            <StackedPopoverRoot>
              <StackedPopoverHeader
                className="bg-(--card-back-actions-menu-bg)"
                title="New Board"
              />
              <CreationMethods
                plan={openPlanner}
                templateDisabled={templateDisabled}
              />
              <Button
                className="w-full"
                onClick={() => setOpen(false)}
                type="button"
                variant="ghost"
              >
                Cancel
              </Button>
            </StackedPopoverRoot>
            <StackedPopoverScreen id="create-board">
              <HeaderCreateBoardScreen
                onBoardCreated={handleBoardCreated}
                onClosePopover={() => {
                  setOpen(false);
                }}
                workspaceId={target}
              />
            </StackedPopoverScreen>
            <StackedPopoverScreen id="template">
              <StackedPopoverHeader
                className="bg-(--card-back-actions-menu-bg)"
                onClose={() => {
                  setOpen(false);
                }}
                title="Templates"
              />
              <div className="bg-(--card-back-actions-menu-bg)">
                <TemplateGallery
                  onBoardCreated={handleBoardCreated}
                  workspaceId={target}
                />
              </div>
            </StackedPopoverScreen>
          </StackedPopoverProvider>
        </PopoverContent>
      </Popover>
    </>
  );
}
