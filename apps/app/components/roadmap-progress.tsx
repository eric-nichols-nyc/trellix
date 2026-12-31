import { cn } from "@repo/design-system/lib/utils";
import { CircleCheck, ListChecks } from "lucide-react";

export function RoadmapProgress({
  completed,
  label,
  total,
}: {
  completed: number;
  label?: string;
  total: number;
}) {
  if (!total) {
    return <span className="block text-xs text-zinc-400">No tasks</span>;
  }
  const done = completed === total;
  const percent = done
    ? 100
    : Math.min(99, Math.round((completed / total) * 100));
  const Icon = done ? CircleCheck : ListChecks;
  return (
    <span className="flex w-full flex-col gap-1.5">
      <progress
        aria-hidden={!label}
        aria-label={label}
        aria-valuetext={`${completed} of ${total} complete (${percent}%)`}
        className={cn(
          "h-1 w-full appearance-none overflow-hidden rounded-full border-0 bg-white/15 [&::-moz-progress-bar]:bg-current [&::-webkit-progress-bar]:bg-transparent [&::-webkit-progress-value]:bg-current",
          done ? "text-emerald-400" : "text-[var(--app-blue-accent)]"
        )}
        max={total}
        value={completed}
      />
      <span
        aria-hidden={!!label}
        className={cn(
          "flex items-center gap-1.5 text-xs tabular-nums",
          done ? "text-emerald-300" : "text-zinc-300"
        )}
      >
        <Icon aria-hidden size={14} />
        {completed} / {total} {total === 1 ? "task" : "tasks"}
        <span className="ml-auto">{percent}%</span>
      </span>
    </span>
  );
}
