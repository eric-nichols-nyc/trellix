import { Check, LoaderCircle } from "lucide-react";

const columns = ["w-4/5", "w-2/3", "w-1/2", "w-3/4"];

export function PlanningProgress({ events }: { events: string[] }) {
  const current = events.at(-1);
  return (
    <div className="relative mx-auto flex w-full max-w-5xl flex-col items-center text-center">
      <div
        aria-hidden
        className="grid h-44 w-full grid-cols-2 gap-4 [mask-image:linear-gradient(black,transparent)] sm:h-60 sm:grid-cols-4"
      >
        {columns.map((width, index) => (
          <div
            className="rounded-2xl border border-white/15 bg-white/15 p-3 motion-safe:animate-pulse"
            key={width}
            style={{ animationDelay: `${index * 180}ms` }}
          >
            <div className={`mb-5 h-3 rounded-full bg-white/50 ${width}`} />
            <div className="mb-3 h-14 rounded-lg bg-white/35" />
            <div className="h-20 rounded-lg bg-white/20" />
          </div>
        ))}
      </div>
      <LoaderCircle
        aria-hidden
        className="-mt-10 mb-4 size-7 motion-safe:animate-spin"
      />
      <output
        aria-atomic="true"
        className="text-balance font-semibold text-2xl tracking-tight sm:text-3xl"
      >
        {current}
      </output>
      <ul
        aria-label="Completed steps"
        className="mt-5 flex min-h-12 max-w-2xl flex-wrap justify-center gap-x-5 gap-y-1 text-sm text-white/85"
      >
        {events
          .slice(0, -1)
          .filter((item) => item !== "Connecting…")
          .map((item) => (
            <li className="flex items-center gap-1.5" key={item}>
              <Check aria-hidden className="size-4 text-emerald-200" />
              {item.replace("…", "")}
            </li>
          ))}
      </ul>
    </div>
  );
}
