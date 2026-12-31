import {
  assistantMessage,
  functionCall,
  ScriptedModel,
} from "@openai/agents/testing";
import { expect, it } from "vitest";
import { runPlanningAgent } from "./agent";
import { answerQuestions } from "./schema";

const brief = "Build a personal finance app";
const questions = {
  result: {
    kind: "questions",
    questions: [
      {
        question: "Who is it for?",
        choices: ["Just me", "A household", "Decide for me"],
      },
    ],
  },
};
const board = {
  name: "Budget",
  lists: [
    {
      name: "First release",
      cards: [
        {
          name: "Record an expense",
          coverSearch: null,
          description: "Record an amount and verify its balance.",
          checklists: [
            { name: "Acceptance", items: ["Check the updated balance"] },
          ],
        },
      ],
    },
  ],
};
const final = {
  result: { kind: "plan", board, backgroundSearch: "finance desk" },
};
const message = (value: unknown) => [assistantMessage(JSON.stringify(value))];
const lookup = (callId: string) => [
  functionCall("getDevelopmentMethodology", {}, { callId }),
];

it("feeds the tool result back to the planner before it pauses for a person", async () => {
  const model = new ScriptedModel([lookup("first"), message(questions)]);
  const { output, turns } = await runPlanningAgent(model, brief);
  expect(output).toEqual(questions);
  expect(turns.map((t) => t.action)).toEqual([
    "getDevelopmentMethodology",
    "questions",
  ]);
  expect(JSON.stringify(model.lastCall?.request.input)).toContain(
    "Software delivery v2"
  );
  expect(JSON.stringify(turns)).not.toContain("Software delivery v2");
  expect(model.firstCall?.request.modelSettings).toMatchObject({
    reasoning: { effort: "medium" },
    store: true,
  });
  model.assertComplete();
});
it("accepts a custom reply, then requires a valid plan", async () => {
  const answers = answerQuestions(questions, ["A couple sharing expenses"]);
  const model = new ScriptedModel([lookup("read"), message(final)]);
  expect((await runPlanningAgent(model, brief, answers)).output).toEqual(final);
  expect(JSON.stringify(model.firstCall?.request.input)).toContain(
    "A couple sharing expenses"
  );
  expect(() => answerQuestions(questions, [])).toThrow();
  await expect(
    runPlanningAgent(new ScriptedModel([message(questions)]), brief, answers)
  ).rejects.toThrow();
});
it("can return directly without reading software guidance", async () => {
  const vacation = {
    result: {
      kind: "questions",
      questions: [
        { question: "When?", choices: ["Spring", "Winter", "Decide for me"] },
      ],
    },
  };
  const model = new ScriptedModel([message(vacation)]);
  const result = await runPlanningAgent(model, "Plan a trip to New York");
  expect(result.output).toEqual(vacation);
  expect(result.turns).toHaveLength(1);
  expect(JSON.stringify(model.firstCall?.request.input)).not.toContain(
    "Software delivery v2"
  );
});
it("rejects repeat tool calls, unknown output fields and empty briefs", async () => {
  await expect(
    runPlanningAgent(new ScriptedModel([lookup("one"), lookup("two")]), brief)
  ).rejects.toThrow();
  await expect(
    runPlanningAgent(
      new ScriptedModel([message({ ...final, ownerId: "untrusted" })]),
      brief
    )
  ).rejects.toThrow();
  await expect(runPlanningAgent(new ScriptedModel(), " ")).rejects.toThrow();
});

it("accepts a plan on the first run when clarification is unnecessary", async () => {
  const model = new ScriptedModel([lookup("read"), message(final)]);
  const result = await runPlanningAgent(
    model,
    "Make a browser-only expense tracker with manual amounts and monthly totals."
  );
  expect(result.output).toEqual(final);
  expect(result.turns.map((turn) => turn.action)).toEqual([
    "getDevelopmentMethodology",
    "plan",
  ]);
});

it("asks two focused questions together and sends the original brief with both replies", async () => {
  const prompt = "I need a workout";
  const pending = {
    result: {
      kind: "questions",
      questions: [
        { question: "What is your goal?", choices: ["Strength", "Endurance"] },
        {
          question: "What equipment is available?",
          choices: ["None", "A gym"],
        },
      ],
    },
  };
  const first = new ScriptedModel([message(pending)]);
  const { output } = await runPlanningAgent(first, prompt);
  expect(output).toEqual(pending);
  const answers = answerQuestions(output, [
    "Decide for me",
    "Resistance bands",
  ]);
  expect(() => answerQuestions(output, ["Strength"])).toThrow();
  const second = new ScriptedModel([message(final)]);
  await runPlanningAgent(second, prompt, answers);
  expect(second.firstCall?.request.input).toEqual([
    {
      role: "user",
      type: "message",
      content: JSON.stringify({ brief: prompt, answers }),
    },
  ]);
  first.assertComplete();
  second.assertComplete();
});

it("rejects an empty or oversized question round", async () => {
  for (const items of [[], new Array(3).fill(questions.result.questions[0])]) {
    const model = new ScriptedModel([
      message({ result: { kind: "questions", questions: items } }),
    ]);
    await expect(runPlanningAgent(model, brief)).rejects.toThrow();
  }
});

it("accepts a new visual phrase for a Mars board in the same model response", async () => {
  const result = {
    kind: "plan",
    board: { ...board, name: "Travel to Mars" },
    backgroundSearch: "mars red planet surface",
  };
  const model = new ScriptedModel([message({ result })]);
  const run = await runPlanningAgent(model, "Travel to Mars");
  expect(run.output.result).toEqual(result);
  expect(run.turns).toHaveLength(1);
  model.assertComplete();
});

it("selects a cover on a single travel stop in one agent response and rejects direct image URLs", async () => {
  const stop = {
    name: "River cruise",
    description: "Take in the bridges.",
    checklists: [],
    coverSearch: "Paris Seine sightseeing boat",
  };
  const prep = {
    name: "Pack for four",
    description: "Bring layers.",
    checklists: [],
    coverSearch: null,
  };
  const result = {
    kind: "plan",
    board: {
      name: "Paris",
      lists: [{ name: "Saturday", cards: [stop, prep] }],
    },
    backgroundSearch: "Paris skyline",
  };
  const model = new ScriptedModel([message({ result })]);
  const run = await runPlanningAgent(
    model,
    "A weekend trip to Paris for a family of four"
  );
  expect(run.output.result).toEqual(result);
  expect(run.turns).toHaveLength(1);
  model.assertComplete();
  const unsafe = { ...stop, coverImage: "https://example.org/unchecked" };
  const invalid = {
    ...result,
    board: { name: "Paris", lists: [{ name: "Saturday", cards: [unsafe] }] },
  };
  await expect(
    runPlanningAgent(
      new ScriptedModel([message({ result: invalid })]),
      "Paris trip"
    )
  ).rejects.toThrow();
});
