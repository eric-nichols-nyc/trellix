import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@repo/design-system/components/ui/dialog";
import { cn } from "@repo/design-system/lib/utils";
import { Check, CircleCheck, Crosshair, ListChecks } from "lucide-react";
import type { Paragraph, PhrasingContent } from "mdast";
import { toString as text } from "mdast-util-to-string";
import type { ReactNode } from "react";
import { RoadmapTasks } from "@/components/roadmap-tasks";
import type { Feature, Roadmap } from "@/lib/roadmaps/parse-roadmap";
import { boardPhases } from "@/lib/roadmaps/standalone-board";

const webLink = /^https?:\/\//i;

function inline(node: PhrasingContent): ReactNode {
  const key = node.position?.start.offset;
  switch (node.type) {
    case "text":
      return node.value;
    case "inlineCode":
      return (
        <code className="rounded bg-muted px-1 text-[0.9em]" key={key}>
          {node.value}
        </code>
      );
    case "strong":
      return <strong key={key}>{node.children.map(inline)}</strong>;
    case "emphasis":
      return <em key={key}>{node.children.map(inline)}</em>;
    case "break":
      return <br key={key} />;
    case "link":
      if (webLink.test(node.url)) {
        return (
          <a
            className="text-blue-700 underline underline-offset-2 dark:text-blue-300"
            href={node.url}
            key={key}
            rel="noopener noreferrer"
            target="_blank"
          >
            {node.children.map(inline)}
          </a>
        );
      }
      // Relative paths belong to the user's repository, not the Trellix origin.
      return (
        <span key={key}>
          {node.children.map(inline)}{" "}
          <span className="text-muted-foreground">({node.url})</span>
        </span>
      );
    case "image":
    case "imageReference":
      return node.alt;
    case "footnoteReference":
    case "html":
      return null;
    default:
      return node.children.map(inline);
  }
}

function Prose({ paragraphs }: { paragraphs: Paragraph[] }) {
  return paragraphs.map((paragraph) => (
    <p
      className="wrap-anywhere text-sm leading-relaxed"
      key={paragraph.position?.start.offset}
    >
      {paragraph.children.map(inline)}
    </p>
  ));
}

function Checklist({ group }: { group: Feature["checklists"][number] }) {
  const checked = group.tasks.filter((task) => task.checked).length;
  return (
    <section className="space-y-2">
      <h4 className="flex items-baseline justify-between gap-3 font-medium text-sm">
        <span className="wrap-anywhere">{group.title}</span>
        <span className="shrink-0 text-muted-foreground text-xs tabular-nums">
          {checked} / {group.tasks.length}
        </span>
      </h4>
      <Prose paragraphs={group.description} />
      <RoadmapTasks
        rows={group.tasks.map((task) => ({
          id: String(task.line),
          depth: task.depth,
          label: text(task.paragraphs),
          content: (
            <div className="flex items-start gap-2.5">
              <span
                aria-hidden
                className={`mt-1 flex size-4 shrink-0 items-center justify-center rounded border ${task.checked ? "border-emerald-600 bg-emerald-600 text-white" : "border-muted-foreground/60"}`}
              >
                {task.checked ? <Check size={13} strokeWidth={3} /> : null}
              </span>
              <span className="sr-only">
                {task.checked ? "Completed" : "Incomplete"}
              </span>
              <div
                className={
                  task.checked ? "min-w-0 text-muted-foreground" : "min-w-0"
                }
              >
                <Prose paragraphs={task.paragraphs} />
              </div>
            </div>
          ),
        }))}
      />
    </section>
  );
}

type Phase = Roadmap["phases"][number];

function tasksOf(card: Feature) {
  return card.checklists.flatMap((group) => group.tasks);
}

function Progress({ completed, total }: { completed: number; total: number }) {
  if (!total) {
    return <span className="text-xs text-zinc-400">No tasks</span>;
  }
  const done = completed === total;
  const percent = done
    ? 100
    : Math.min(99, Math.round((completed / total) * 100));
  const Icon = done ? CircleCheck : ListChecks;
  return (
    <span className="flex w-full flex-col gap-1.5">
      <span className="h-1 overflow-hidden rounded-full bg-white/15">
        <span
          className={cn(
            "block h-full rounded-full",
            done ? "bg-emerald-400" : "bg-[var(--app-blue-accent)]"
          )}
          style={{ width: `${(completed / total) * 100}%` }}
        />
      </span>
      <span
        className={cn(
          "flex items-center gap-1.5 text-xs tabular-nums",
          done ? "text-emerald-300" : "text-zinc-300"
        )}
      >
        <Icon aria-hidden size={14} />
        {completed} / {total} tasks
        <span className="ml-auto">{percent}%</span>
      </span>
    </span>
  );
}

function Card({
  card,
  focused,
  phase,
}: {
  card: Feature;
  focused: boolean;
  phase: string;
}) {
  const tasks = tasksOf(card);
  const focusClass = focused
    ? "bg-[#20334d] ring-2 ring-[var(--app-blue-accent)]"
    : undefined;
  const focusId = focused ? "roadmap-focus" : undefined;
  const first = focused ? tasks.find((task) => !task.checked) : undefined;
  return (
    <Dialog>
      <DialogTrigger asChild>
        <button
          className={cn(
            "flex w-full cursor-pointer flex-col gap-3 rounded-lg bg-[rgb(36,37,40)] p-3 text-left text-zinc-100 shadow-sm outline-none hover:ring-2 hover:ring-blue-300 focus-visible:ring-2 focus-visible:ring-white",
            focusClass
          )}
          id={focusId}
          type="button"
        >
          {focused ? (
            <span className="flex items-center gap-1.5 font-semibold text-blue-200 text-xs">
              <Crosshair aria-hidden size={14} />
              Current focus
            </span>
          ) : null}
          <span className="wrap-anywhere font-medium text-sm leading-5">
            {card.title}
          </span>
          <Progress
            completed={tasks.filter((task) => task.checked).length}
            total={tasks.length}
          />
          {first !== undefined && (
            <span className="w-full border-white/15 border-t pt-2.5 text-xs text-zinc-200">
              <span className="mb-1 block font-semibold text-blue-200">
                First incomplete task
              </span>
              <span className="line-clamp-3 wrap-anywhere leading-4.5">
                {text(first.paragraphs)}
              </span>
            </span>
          )}
        </button>
      </DialogTrigger>
      <DialogContent className="dark max-h-[88dvh] grid-rows-[auto_auto_minmax(0,1fr)] overflow-hidden bg-card text-card-foreground sm:max-w-2xl">
        <DialogTitle className="line-clamp-3 wrap-anywhere pr-6 leading-snug">
          {card.title}
        </DialogTitle>
        <DialogDescription className="wrap-anywhere">
          {phase} · Read only
        </DialogDescription>
        <div className="min-h-0 space-y-5 overflow-y-auto overscroll-contain pr-2">
          {card.description.length > 1 && card.checklists.length > 0 ? (
            <details className="space-y-3">
              <summary className="cursor-pointer text-muted-foreground text-sm">
                Feature notes
              </summary>
              <Prose paragraphs={card.description} />
            </details>
          ) : (
            <Prose paragraphs={card.description} />
          )}
          {card.checklists.map((group) => (
            <Checklist group={group} key={group.line} />
          ))}
          {!card.checklists.length && <p>No checklist items yet.</p>}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function PhaseList({ phase, focus }: { phase: Phase; focus?: string }) {
  const tasks = phase.cards.flatMap(tasksOf);
  return (
    <section
      aria-label={phase.title}
      className="flex max-h-full w-[284px] max-w-[85vw] shrink-0 snap-start flex-col rounded-xl bg-[#101114] shadow-md"
    >
      <div className="flex shrink-0 items-start justify-between gap-2 px-4 pt-3.5 pb-2">
        <h2
          className="wrap-anywhere font-semibold text-sm leading-5"
          title={phase.title}
        >
          {phase.title}
        </h2>
        <span className="mt-0.5 shrink-0 rounded bg-white/10 px-1.5 py-0.5 text-xs text-zinc-300 tabular-nums">
          {tasks.filter((task) => task.checked).length}/{tasks.length}
        </span>
      </div>
      <div className="min-h-0 overflow-y-auto overscroll-y-contain px-2 pt-1 pb-2 [scrollbar-width:thin]">
        {phase.number.length === 0 && (
          <p className="px-4 pb-2 text-xs text-zinc-400">
            Excluded from roadmap progress
          </p>
        )}
        {phase.description.length > 0 && (
          <details className="mb-2 px-2 text-xs text-zinc-300">
            <summary className="cursor-pointer py-1">Phase notes</summary>
            <Prose paragraphs={phase.description} />
          </details>
        )}
        {phase.cards.length === 0 && (
          <p className="px-2 pb-2 text-sm text-zinc-400">No features yet.</p>
        )}
        <ul className="space-y-2">
          {phase.cards.map((card) => (
            <li key={card.line}>
              <Card
                card={card}
                focused={focus === card.number}
                phase={phase.title}
              />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function RoadmapPreview({ roadmap }: { roadmap: Roadmap }) {
  const { title, phases, counts, warnings, focus } = roadmap;
  const lists = boardPhases(roadmap);
  const focused = phases
    .flatMap((phase) => phase.cards)
    .find((card) => card.number === focus);
  return (
    <section
      aria-label="Roadmap preview"
      className="flex min-h-0 flex-1 flex-col bg-linear-to-br from-[#174471] via-[#165884] to-[#157575]"
    >
      <div className="flex max-h-[45%] shrink-0 flex-wrap items-center gap-x-6 gap-y-3 overflow-y-auto bg-black/30 px-4 py-3">
        <div className="min-w-0 grow">
          <h1 className="line-clamp-2 wrap-anywhere font-semibold text-lg leading-tight">
            {title}
          </h1>
          <p className="mt-1 text-blue-100 text-xs">
            {phases.length} phases · {counts.cards} active cards ·{" "}
            {counts.checklists} checklists
          </p>
        </div>
        {focused !== undefined && (
          <button
            className="flex min-w-0 max-w-full cursor-pointer items-center gap-2 rounded-md py-1 text-left text-sm hover:underline md:max-w-xs"
            onClick={() => {
              const target = document.getElementById("roadmap-focus");
              target?.focus({ preventScroll: true });
              target?.scrollIntoView({ block: "nearest", inline: "center" });
            }}
            type="button"
          >
            <Crosshair aria-hidden className="shrink-0" size={16} />
            <span className="truncate">
              <span className="sr-only">Current focus </span>
              {focused.title}
            </span>
          </button>
        )}
        <div className="w-44 max-w-full grow md:grow-0">
          <Progress completed={counts.completed} total={counts.total} />
        </div>
      </div>
      {warnings.length > 0 && (
        <details
          className="max-h-28 shrink-0 overflow-y-auto wrap-anywhere bg-amber-950 px-4 py-2 text-amber-100 text-sm"
          open
        >
          <summary className="cursor-pointer">
            Review {warnings.length} parsing{" "}
            {warnings.length === 1 ? "warning" : "warnings"}
          </summary>
          <ul>
            {warnings.map((warning) => (
              <li key={warning}>{warning}</li>
            ))}
          </ul>
        </details>
      )}
      <div className="flex min-h-0 flex-1 scroll-px-4 max-sm:snap-x items-start gap-4 overflow-x-auto overscroll-x-contain p-4">
        {lists.map((phase) => (
          <PhaseList focus={focus} key={phase.line} phase={phase} />
        ))}
      </div>
    </section>
  );
}
