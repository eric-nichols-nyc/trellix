"use client";

import { Button } from "@repo/design-system/components/ui/button";
import { ArrowUp, Check, ChevronDown, Sparkles, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { PlanningEvent } from "@/lib/api/planning";

type Proposal = Extract<PlanningEvent, { type: "proposal" }>;
type Turn = { id: string; request: string; summary: string[] };
type Props = {
  preview: (instruction: string) => Promise<Proposal | undefined>;
  apply: (proposal: Proposal) => Promise<boolean>;
  finish: () => void;
  status: string;
  error: string;
};

function Changes({ summary }: { summary: string[] }) {
  return (
    <ul className="grid list-disc gap-1 pl-5">
      {summary.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  );
}

export function BoardChat({ preview, apply, finish, status, error }: Props) {
  const [minimized, setMinimized] = useState(false);
  const [draft, setDraft] = useState("");
  const [proposal, setProposal] = useState<Proposal>();
  const [history, setHistory] = useState<Turn[]>([]);
  const input = useRef<HTMLTextAreaElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const busy = Boolean(status);
  const applying = busy && Boolean(proposal);
  useEffect(() => {
    if (log.current) {
      log.current.scrollTop = log.current.scrollHeight;
    }
    if (!(busy || proposal || minimized)) {
      input.current?.focus({ preventScroll: true });
    }
  }, [busy, proposal, minimized]);

  async function send() {
    if (busy || !draft.trim()) {
      return;
    }
    if (!proposal) {
      setProposal(await preview(draft.trim()));
    } else if (await apply(proposal)) {
      const turn = {
        id: crypto.randomUUID(),
        request: draft.trim(),
        summary: proposal.summary,
      };
      setHistory((previous) => [...previous, turn]);
      setProposal(undefined);
      setDraft("");
    }
  }

  if (minimized) {
    return (
      <Button
        className="fixed right-4 bottom-20 z-40 rounded-full bg-indigo-600 text-white shadow-lg hover:bg-indigo-700"
        onClick={() => setMinimized(false)}
        type="button"
      >
        <Sparkles aria-hidden /> Board chat
      </Button>
    );
  }
  return (
    <aside
      aria-label="Board chat"
      className="fixed bottom-20 left-1/2 z-40 flex max-h-[min(70dvh,32rem)] w-[min(34rem,calc(100vw-1.5rem))] -translate-x-1/2 flex-col gap-3 rounded-2xl border border-white/15 bg-[#20212b] p-4 text-sm text-white shadow-2xl"
    >
      <div className="flex shrink-0 items-center gap-2">
        <Sparkles aria-hidden className="size-4 text-indigo-300" />
        <h2 className="font-semibold">Board chat</h2>
        <Button
          aria-label="Minimize board chat"
          className="ml-auto size-8 text-white hover:bg-white/15 hover:text-white"
          onClick={() => setMinimized(true)}
          size="icon"
          type="button"
          variant="ghost"
        >
          <ChevronDown aria-hidden />
        </Button>
        <Button
          aria-label="Finish board chat"
          className="size-8 text-white hover:bg-white/15 hover:text-white"
          disabled={applying}
          onClick={finish}
          size="icon"
          type="button"
          variant="ghost"
        >
          <X aria-hidden />
        </Button>
      </div>
      <div
        className="grid min-h-0 gap-3 overflow-y-auto wrap-anywhere pr-1"
        ref={log}
        role="log"
      >
        <p className="text-slate-300">
          Your board is saved. Describe a change to preview it before applying.
        </p>
        {history.map((turn) => (
          <div className="grid gap-2" key={turn.id}>
            <p className="max-w-[90%] justify-self-end rounded-xl bg-indigo-600 px-3 py-2">
              {turn.request}
            </p>
            <p className="flex items-center gap-1.5 font-medium text-emerald-300">
              <Check aria-hidden className="size-4" /> Applied
            </p>
            <Changes summary={turn.summary} />
          </div>
        ))}
        {(busy || proposal !== undefined) && (
          <p className="max-w-[90%] justify-self-end rounded-xl bg-indigo-600 px-3 py-2">
            {draft}
          </p>
        )}
        {proposal !== undefined && (
          <div className="grid gap-1.5 rounded-xl bg-white/5 p-3">
            <p className="font-semibold text-indigo-200">Proposed changes</p>
            <Changes summary={proposal.summary} />
          </div>
        )}
      </div>
      <form
        className="grid shrink-0 gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
      >
        {status.length > 0 && (
          <output className="text-indigo-200">{status}</output>
        )}
        {error.length > 0 && (
          <p className="text-rose-200" role="alert">
            {error}
          </p>
        )}
        {proposal ? (
          <div className="flex justify-end gap-2">
            <Button
              className="text-white hover:bg-white/15 hover:text-white"
              disabled={busy}
              onClick={() => setProposal(undefined)}
              type="button"
              variant="ghost"
            >
              Discard
            </Button>
            <Button
              className="bg-indigo-600 text-white hover:bg-indigo-700 hover:text-white"
              disabled={busy}
              type="submit"
            >
              Apply changes
            </Button>
          </div>
        ) : (
          <div className="flex items-end gap-2 rounded-2xl border border-white/30 bg-black/15 p-2 focus-within:ring-2 focus-within:ring-indigo-300">
            <textarea
              aria-label="Change request"
              className="max-h-28 min-h-9 flex-1 resize-none bg-transparent px-2 py-2 outline-none [field-sizing:content] placeholder:text-slate-400"
              disabled={busy}
              maxLength={1200}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  setMinimized(true);
                }
                if (
                  e.key === "Enter" &&
                  !e.shiftKey &&
                  !e.nativeEvent.isComposing
                ) {
                  e.preventDefault();
                  e.currentTarget.form?.requestSubmit();
                }
              }}
              placeholder="Add a list, move a card, rename a task…"
              ref={input}
              required
              rows={1}
              value={draft}
            />
            <Button
              aria-label="Preview changes"
              className="size-9 rounded-full bg-indigo-400 text-slate-950 hover:bg-indigo-300"
              disabled={busy || !draft.trim()}
              type="submit"
            >
              <ArrowUp aria-hidden />
            </Button>
          </div>
        )}
        <p className="text-slate-300 text-xs">
          OpenAI receives the board and your request. Chat ends on reload or
          after 30 minutes.
        </p>
      </form>
    </aside>
  );
}
