"use client";

import { Button } from "@repo/design-system/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@repo/design-system/components/ui/dialog";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowUp, PanelsTopLeft, Sparkles, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { type PlanningEvent, pendingPlan } from "@/lib/api/planning";
import { useUser } from "@/lib/auth/client";
import { PlanningExamples } from "./planning-examples";
import { PlanningProgress } from "./planning-progress";
import { PlanningQuestions } from "./planning-questions";
import { usePlanning } from "./use-planning";

type Questions = Extract<PlanningEvent, { type: "questions" }>["questions"];
type Props = {
  workspaceId: string;
  workspaceName: string;
  direct: boolean;
  search: boolean;
  close: () => void;
  restoreFocus: () => void;
};

function handOff(
  client: ReturnType<typeof useQueryClient>,
  result: Extract<PlanningEvent, { type: "ready" | "created" }>,
  requestId: string,
  workspaceId: string
) {
  const session = result.type === "ready" ? result : result.session;
  if (session) {
    client.setQueryData(pendingPlan(result.boardKey), {
      ...session,
      type: "ready",
      boardKey: result.boardKey,
      personal: result.type === "created" ? true : undefined,
      requestId,
      workspaceId,
    });
  }
}

function heading(asking: boolean, name?: string | null) {
  if (asking) {
    return "A few details for your board";
  }
  return name ? `What are you planning, ${name}?` : "What are you planning?";
}

export function PlanningDialog({
  workspaceId,
  workspaceName,
  direct,
  search,
  close,
  restoreFocus,
}: Props) {
  const { user } = useUser();
  const router = useRouter();
  const client = useQueryClient();
  const [prompt, setPrompt] = useState("");
  const [publicTopic, setTopic] = useState("");
  const [questions, setQuestions] = useState<Questions>([]);
  const [answers, setAnswers] = useState<string[]>([]);
  const request = useRef<{ key: string; id: string } | null>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const { status, events, submit, cancel, error } = usePlanning();
  const [navigating, startTransition] = useTransition();
  const [created, setCreated] = useState(false);
  const busy = Boolean(status) || created;
  const cancelButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (created && !navigating) {
      close();
    }
  }, [created, navigating, close]);
  const asking = questions.length > 0;
  useEffect(() => {
    if (busy) {
      cancelButton.current?.focus();
    } else if (asking) {
      title.current?.focus();
    } else {
      field.current?.focus();
    }
  }, [asking, busy]);

  function dismiss() {
    cancel();
    close();
  }
  async function generate() {
    const key = JSON.stringify([prompt.trim(), publicTopic.trim()]);
    if (request.current?.key !== key) {
      request.current = { key, id: crypto.randomUUID() };
    }
    const requestId = request.current.id;
    const result = await submit(
      direct
        ? {
            action: "create",
            workspaceId,
            requestId,
            prompt: prompt.trim(),
            answers: asking
              ? questions.map(({ question }, index) => ({
                  question,
                  answer: answers[index].trim(),
                }))
              : undefined,
          }
        : {
            action: "generate",
            workspaceId,
            requestId,
            prompt,
            publicTopic,
            answers: answers.map((answer, index) => ({ answer, index })),
          }
    );
    if (result?.type === "questions") {
      setQuestions(result.questions);
      setAnswers(result.questions.map(() => ""));
    }
    if (result?.type !== "created" && result?.type !== "ready") {
      return;
    }
    handOff(client, result, requestId, workspaceId);
    setCreated(true);
    startTransition(() => {
      router.push(`/b/${encodeURIComponent(result.boardKey)}`);
      router.refresh();
    });
  }
  const visibleEvents = created ? ["Opening your board…"] : events;
  const hint = direct
    ? "OpenAI receives your brief and answers. Unsplash receives search phrases for the background and selected card covers. Leave out private details."
    : "OpenAI receives your brief and answers. Leave out private details.";
  return (
    <Dialog
      onOpenChange={(open) => {
        if (!open) {
          dismiss();
        }
      }}
      open
    >
      <DialogContent
        className="flex h-dvh max-h-dvh w-screen max-w-none flex-col gap-0 overflow-y-auto rounded-none border-0 bg-indigo-800 p-0 text-white sm:max-w-none"
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          restoreFocus();
        }}
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          field.current?.focus();
        }}
        showCloseButton={false}
        style={{
          backgroundImage:
            "radial-gradient(ellipse at 50% 10%, #345cbb, transparent 68%), linear-gradient(135deg, #513aa4, #46379f 50%, #763ca1)",
        }}
      >
        <div className="flex shrink-0 items-center justify-between gap-4 px-5 py-4 sm:px-9 sm:py-7">
          <div className="flex min-w-0 items-center gap-2.5">
            <PanelsTopLeft aria-hidden className="size-7 shrink-0" />
            <span className="font-semibold text-lg tracking-tight">
              Trellix
            </span>
            <span className="truncate border-white/35 border-l pl-3 text-sm text-white/85">
              {workspaceName}
            </span>
          </div>
          <Button
            aria-label="Cancel"
            className="size-11 rounded-full bg-white/15 text-white hover:bg-white/25"
            onClick={dismiss}
            ref={cancelButton}
            type="button"
          >
            <X aria-hidden className="size-5" />
          </Button>
        </div>
        <div className="my-auto w-full shrink-0 px-5 py-6 sm:px-10">
          {busy === true && <PlanningProgress events={visibleEvents} />}
          <form
            className="mx-auto w-full max-w-3xl"
            hidden={busy}
            onSubmit={(event) => {
              event.preventDefault();
              if (!busy && prompt.trim() && answers.every((a) => a.trim())) {
                generate();
              }
            }}
          >
            <div className="mx-auto max-w-2xl">
              <div className="mb-3 flex items-center gap-2 font-medium text-sm text-sky-100">
                <Sparkles aria-hidden className="size-4" />
                Plan with AI
              </div>
              <DialogTitle
                className="text-balance font-semibold text-3xl tracking-tight outline-none sm:text-4xl"
                ref={title}
                tabIndex={-1}
              >
                {heading(asking, user?.firstName)}
              </DialogTitle>
              <DialogDescription className="mt-2 text-base text-white/85">
                {asking
                  ? "Choose an option, write your own answer or let Trellix decide."
                  : "Describe your idea and we’ll turn it into a board."}
              </DialogDescription>
              {asking ? (
                <>
                  <p className="mt-4 line-clamp-2 wrap-anywhere text-sm text-white/80">
                    {prompt}
                  </p>
                  <PlanningQuestions
                    answers={answers}
                    change={setAnswers}
                    questions={questions}
                  />
                  <div className="mt-6 flex justify-between gap-2">
                    <Button
                      className="bg-transparent text-white hover:bg-white/15"
                      onClick={() => {
                        setQuestions([]);
                        setAnswers([]);
                      }}
                      type="button"
                    >
                      Edit brief
                    </Button>
                    <Button
                      className="rounded-full bg-white px-5 text-indigo-950 hover:bg-sky-100"
                      disabled={busy || answers.some((a) => !a.trim())}
                      type="submit"
                    >
                      Create board
                    </Button>
                  </div>
                </>
              ) : (
                <>
                  <div className="mt-6 flex items-end gap-2 rounded-[2rem] border border-white/30 bg-[#191a2b] p-2.5 shadow-xl focus-within:ring-2 focus-within:ring-sky-300">
                    <textarea
                      aria-label="Project brief"
                      className="max-h-44 min-h-11 min-w-0 flex-1 resize-none bg-transparent px-3 py-2.5 text-base text-white outline-none [field-sizing:content] placeholder:text-slate-400"
                      disabled={busy}
                      maxLength={4000}
                      onChange={(event) => setPrompt(event.target.value)}
                      onKeyDown={(event) => {
                        if (
                          event.key === "Enter" &&
                          !event.shiftKey &&
                          !event.nativeEvent.isComposing
                        ) {
                          event.preventDefault();
                          event.currentTarget.form?.requestSubmit();
                        }
                      }}
                      placeholder="A weekend in Paris for a family of four…"
                      ref={field}
                      required
                      rows={1}
                      value={prompt}
                    />
                    <Button
                      aria-label={direct ? "Create board" : "Plan board"}
                      className="size-11 shrink-0 rounded-full bg-sky-300 text-indigo-950 hover:bg-sky-200"
                      disabled={busy || !prompt.trim()}
                      type="submit"
                    >
                      <ArrowUp aria-hidden className="size-5" />
                    </Button>
                  </div>
                  <p className="mt-2 mr-2 text-right text-white/80 text-xs">
                    Enter to submit · Shift + Enter for a new line
                  </p>
                  {!direct && search && (
                    <label className="mt-4 block text-sm">
                      Public web search topic (optional)
                      <input
                        className="mt-1 block w-full rounded-lg border border-white/40 bg-black/20 p-2"
                        maxLength={150}
                        onChange={(e) => setTopic(e.target.value)}
                        value={publicTopic}
                      />
                      Only this topic may be sent for web research. Leave blank
                      to skip search.
                    </label>
                  )}
                </>
              )}
              {error.length > 0 && (
                <p
                  className="mt-4 rounded-xl bg-black/30 p-3 text-sm"
                  role="alert"
                >
                  {error}
                </p>
              )}
            </div>
            {!asking && (
              <PlanningExamples
                choose={(example) => {
                  setPrompt(example);
                  field.current?.focus();
                }}
              />
            )}
          </form>
        </div>
        <p className="mx-auto max-w-2xl shrink-0 px-6 pt-5 pb-14 text-center text-white/80 text-xs sm:py-8">
          {hint}
        </p>
      </DialogContent>
    </Dialog>
  );
}
