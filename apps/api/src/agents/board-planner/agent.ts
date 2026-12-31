import { readFile } from "node:fs/promises";
import { join } from "node:path";
import {
  Agent,
  type Model,
  OpenAIProvider,
  Runner,
  tool,
} from "@openai/agents";
import { z } from "zod";
import {
  type Answers,
  agentOutputSchema,
  briefSchema,
  planOutputSchema,
} from "./schema";

const planStarted = /"kind"\s*:\s*"plan"/;
type AgentProgress = (
  activity: "methodology" | "organizing" | "checking"
) => void;

type RunOptions = { signal?: AbortSignal; report?: AgentProgress };

export const planningModel = "gpt-6.2-sol";

export async function runPlanningAgent(
  model: Model,
  brief: string,
  reply?: Answers,
  { signal = AbortSignal.timeout(90_000), report }: RunOptions = {}
) {
  const prompt = briefSchema.parse(brief);
  let readMethodology = false;
  const methodology = tool({
    name: "getDevelopmentMethodology",
    description:
      "Read the project's software delivery guide. Use only for software development.",
    parameters: z.strictObject({}),
    errorFunction: null,
    execute() {
      if (readMethodology) {
        throw new Error("The guide was already supplied.");
      }
      readMethodology = true;
      report?.("methodology");
      return readFile(join(__dirname, "methodology.md"), "utf8");
    },
  });

  const agent = new Agent({
    name: "Trellix planner",
    model,
    instructions: await readFile(join(__dirname, "prompt.md"), "utf8"),
    tools: [methodology],
    modelSettings: {
      reasoning: { effort: "medium" },
      store: true,
      parallelToolCalls: false,
      maxTokens: 6000,
      retry: { maxRetries: 0 },
    },
    outputType: reply ? planOutputSchema : agentOutputSchema,
  });
  const runner = new Runner({ tracingDisabled: true });
  const run = await runner.run(
    agent,
    JSON.stringify({ brief: prompt, answers: reply }),
    {
      stream: true,
      maxTurns: 3,
      signal,
    }
  );
  // Only expose phase transitions. Never forward model text or reasoning.
  let prefix = "";
  let organizing = false;
  for await (const event of run) {
    if (
      !organizing &&
      event.type === "raw_model_stream_event" &&
      event.data.type === "output_text_delta"
    ) {
      prefix = (prefix + event.data.delta).slice(0, 150);
      if (planStarted.test(prefix)) {
        organizing = true;
        report?.("organizing");
      }
    }
  }
  await run.completed;
  signal.throwIfAborted();
  if (organizing) {
    report?.("checking");
  }
  const output = agentOutputSchema.parse(run.finalOutput);
  if (reply && output.result.kind !== "plan") {
    throw new Error("Second clarification round rejected.");
  }
  // Never expose raw provider events, secrets, tool contents or reasoning items.
  const turns = run.rawResponses.map(({ usage, output: items }, index) => ({
    turn: index + 1,
    action: items.some(
      (item) => item.type === "function_call" && item.name === methodology.name
    )
      ? methodology.name
      : output.result.kind,
    inputTokens: usage.inputTokens,
    outputTokens: usage.outputTokens,
  }));
  return { output, turns };
}

export async function planWithAgent(
  apiKey: string,
  prompt: string,
  answers?: Answers,
  options?: RunOptions
) {
  const provider = new OpenAIProvider({
    apiKey,
    useResponses: true,
    baseURL: "https://api.openai.com/v1",
  });
  try {
    const model = await provider.getModel(planningModel);
    return await runPlanningAgent(model, prompt, answers, options);
  } finally {
    await provider.close();
  }
}
