import { Check, ChevronRight, ListChecks } from "lucide-react";
import type { Paragraph, PhrasingContent } from "mdast";
import type { ReactNode } from "react";
import type { Feature, Roadmap } from "@/lib/roadmaps/parse-roadmap";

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
      <ul className="space-y-2">
        {group.tasks.map((task) => (
          <li
            className="flex items-start gap-2.5"
            key={task.line}
            style={{ paddingInlineStart: Math.min(4, task.depth) * 16 }}
          >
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
          </li>
        ))}
      </ul>
    </section>
  );
}

function Card({ card, focused }: { card: Feature; focused: boolean }) {
  const tasks = card.checklists.flatMap((group) => group.tasks);
  return (
    <details
      className={`group rounded-lg border bg-card text-card-foreground ${focused ? "border-blue-500" : ""}`}
      open={focused}
    >
      <summary className="flex cursor-pointer list-none flex-wrap items-center gap-2 rounded-lg px-4 py-3 text-sm focus-visible:outline-2 focus-visible:outline-ring">
        <ChevronRight
          aria-hidden
          className="shrink-0 transition-transform group-open:rotate-90 motion-reduce:transition-none"
          size={16}
        />
        <span className="min-w-32 flex-1 wrap-anywhere font-medium">
          {card.title}
        </span>
        {focused ? (
          <span className="rounded bg-blue-100 px-2 py-0.5 font-medium text-blue-800 text-xs dark:bg-blue-950 dark:text-blue-200">
            Current focus
          </span>
        ) : null}
        <span className="flex items-center gap-1 text-muted-foreground text-xs tabular-nums">
          <ListChecks aria-hidden size={16} />
          {tasks.filter((task) => task.checked).length} / {tasks.length}
        </span>
      </summary>
      <div className="space-y-5 border-t p-4 sm:px-10">
        <Prose paragraphs={card.description} />
        {card.checklists.map((group) => (
          <Checklist group={group} key={group.line} />
        ))}
        {card.checklists.length === 0 && (
          <p className="text-muted-foreground text-sm">
            No checklist items yet.
          </p>
        )}
      </div>
    </details>
  );
}

export function RoadmapPreview({ roadmap }: { roadmap: Roadmap }) {
  const { title, phases, counts, deferred, warnings } = roadmap;
  return (
    <section aria-label="Roadmap preview" className="space-y-6">
      <div className="space-y-4">
        <h2 className="wrap-anywhere font-semibold text-2xl tracking-tight">
          {title}
        </h2>
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            ["Phases", phases.length],
            ["Cards", counts.cards],
            ["Checklists", counts.checklists],
            ["Tasks complete", `${counts.completed} / ${counts.total}`],
          ].map(([label, value]) => (
            <div className="rounded-lg border bg-card px-4 py-3" key={label}>
              <dt className="text-muted-foreground text-sm">{label}</dt>
              <dd className="font-semibold text-xl tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
      </div>
      {warnings.length > 0 && (
        <details
          className="rounded-lg border border-amber-500/60 bg-amber-500/5 p-4 text-sm"
          open
        >
          <summary className="cursor-pointer font-semibold">
            Review {warnings.length} parsing{" "}
            {warnings.length === 1 ? "warning" : "warnings"}
          </summary>
          <ul className="mt-3 max-h-40 list-disc space-y-1 overflow-auto pl-5">
            {warnings.map((warning) => (
              <li className="wrap-anywhere" key={warning}>
                {warning}
              </li>
            ))}
          </ul>
        </details>
      )}
      {phases.map((phase) => (
        <section className="space-y-2" key={phase.line}>
          <h3 className="wrap-anywhere font-semibold">{phase.title}</h3>
          <Prose paragraphs={phase.description} />
          {phase.cards.length === 0 && (
            <p className="text-muted-foreground text-sm">No features yet.</p>
          )}
          {phase.cards.map((card) => (
            <Card
              card={card}
              focused={roadmap.focus === card.number}
              key={card.line}
            />
          ))}
        </section>
      ))}
      {deferred.length > 0 && (
        <details className="space-y-4 rounded-lg border p-4">
          <summary className="cursor-pointer font-semibold">
            To Do Later · Excluded from progress
          </summary>
          {deferred.map((group) => (
            <Checklist group={group} key={group.line} />
          ))}
        </details>
      )}
    </section>
  );
}
