"use client";

import { ChevronRight } from "lucide-react";
import { type ReactNode, useState } from "react";

type Row = { id: string; depth: number; label: string; content: ReactNode };

// Deeper descendants share the second visual level. Collapse affects
// presentation only, so callers compute progress over the full checklist.
export function RoadmapTasks({ rows }: { rows: Row[] }) {
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const groups: { parent: Row; children: Row[] }[] = [];
  for (const row of rows) {
    const last = groups.at(-1);
    if (row.depth && last) {
      last.children.push(row);
    } else {
      groups.push({ parent: row, children: [] });
    }
  }
  return (
    <ul className="space-y-2">
      {groups.map(({ parent, children }) => {
        const closed = collapsed.has(parent.id);
        return (
          <li key={parent.id}>
            <div className="flex items-start gap-1">
              {children.length > 0 && (
                <button
                  aria-expanded={!closed}
                  aria-label={`Subtasks of ${parent.label}`}
                  className="rounded p-1 hover:bg-white/10"
                  onClick={() =>
                    setCollapsed((old) => {
                      const next = new Set(old);
                      if (closed) {
                        next.delete(parent.id);
                      } else {
                        next.add(parent.id);
                      }
                      return next;
                    })
                  }
                  type="button"
                >
                  <ChevronRight
                    aria-hidden
                    className={closed ? "size-4" : "size-4 rotate-90"}
                  />
                </button>
              )}
              <div className="min-w-0 flex-1">{parent.content}</div>
            </div>
            {!closed && children.length > 0 && (
              <ul className="mt-2 ml-3 space-y-2 border-white/20 border-l pl-5">
                {children.map((child) => (
                  <li key={child.id}>{child.content}</li>
                ))}
              </ul>
            )}
          </li>
        );
      })}
    </ul>
  );
}
