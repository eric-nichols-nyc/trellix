import { Button } from "@repo/design-system/components/ui/button";
import type { PlanningEvent } from "@/lib/api/planning";

type Questions = Extract<PlanningEvent, { type: "questions" }>["questions"];

export function PlanningQuestions({
  questions,
  answers,
  change,
}: {
  questions: Questions;
  answers: string[];
  change: (answers: string[]) => void;
}) {
  return (
    <div className="mt-5 grid min-w-0 gap-5">
      {questions.map(({ question, choices }, index) => {
        const choose = (value: string) => {
          const next = [...answers];
          next[index] = value;
          change(next);
        };
        return (
          <fieldset className="min-w-0" key={question}>
            <legend className="mb-2 max-w-full wrap-anywhere font-medium">
              {question}
            </legend>
            <div className="flex flex-wrap gap-2">
              {[...new Set([...choices, "Decide for me"])].map((choice) => (
                <Button
                  aria-pressed={answers[index] === choice}
                  className="h-auto min-h-10 max-w-full whitespace-normal wrap-anywhere rounded-full border border-white/35 bg-white/10 px-4 py-2 text-left text-white hover:bg-white/20 aria-pressed:bg-white aria-pressed:text-indigo-950"
                  key={choice}
                  onClick={() => choose(choice)}
                  type="button"
                >
                  {choice}
                </Button>
              ))}
            </div>
            <input
              aria-label={`Your answer to ${question}`}
              className="mt-3 w-full rounded-xl border border-white/30 bg-slate-950/35 px-4 py-3 text-white placeholder:text-white/70 focus-visible:outline-sky-200"
              maxLength={500}
              onChange={(e) => choose(e.target.value)}
              placeholder="Or type your own answer"
              required
              value={answers[index]}
            />
          </fieldset>
        );
      })}
    </div>
  );
}
