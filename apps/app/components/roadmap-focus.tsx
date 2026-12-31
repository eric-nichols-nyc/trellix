import { Crosshair } from "lucide-react";

export function RoadmapFocusLabel() {
  return (
    <span className="flex items-center gap-1.5 font-semibold text-blue-200 text-xs">
      <Crosshair aria-hidden size={14} />
      Current focus
    </span>
  );
}

export function FirstIncompleteTask({
  task,
  id,
}: {
  task: string;
  id?: string;
}) {
  return (
    <span
      className="block w-full border-white/15 border-t pt-2.5 text-xs text-zinc-200"
      id={id}
    >
      <span className="mb-1 block font-semibold text-blue-200">
        First incomplete task
      </span>
      <span className="line-clamp-3 wrap-anywhere leading-4.5">{task}</span>
    </span>
  );
}
