import { readFileSync } from "node:fs";
import { config } from "dotenv";
import { z } from "zod";
import { planningModel, planWithAgent } from "../agents/board-planner/agent";
import { answerQuestions } from "../agents/board-planner/schema";
import { checkParisCovers } from "./cover-check";

function loadPreviewKeys(checkCovers: boolean) {
  const local: Record<string, string> = {};
  config({ quiet: true, processEnv: local });
  const apiKey =
    process.env.OPEN_AI_KEY?.trim() ||
    process.env.OPENAI_API_KEY?.trim() ||
    local.OPEN_AI_KEY?.trim() ||
    local.OPENAI_API_KEY?.trim();
  if (!apiKey) {
    process.stderr.write("Missing API key in the API environment.\n");
    return;
  }
  if (checkCovers) {
    process.env.UNSPLASH_ACCESS_KEY ||= local.UNSPLASH_ACCESS_KEY ?? "";
    if (!process.env.UNSPLASH_ACCESS_KEY.trim()) {
      process.stderr.write("Missing Unsplash access key. No requests sent.\n");
      return;
    }
  }
  return apiKey;
}

async function main() {
  const [flag, input, ...answers] = process.argv.slice(2);
  const checkCovers = input === "--paris-covers";
  const brief = checkCovers
    ? "A weekend trip to Paris for a family of four"
    : input;
  if (flag !== "--live" || !brief?.trim() || (checkCovers && answers.length)) {
    process.stderr.write(
      'Usage: pnpm --filter api --silent plan:preview --live "brief" [one answer per question, with previous JSON on stdin]\nFor the fixed Paris check, use pnpm check:ai-covers:live from the repository root.\n'
    );
    process.exitCode = 2;
    return;
  }
  if (answers.length && process.stdin.isTTY) {
    process.stderr.write(
      "Pipe the previous questions JSON to stdin when passing answers.\n"
    );
    process.exitCode = 2;
    return;
  }
  const reply = answers.length
    ? answerQuestions(JSON.parse(readFileSync(0, "utf8")), answers)
    : undefined;
  const apiKey = loadPreviewKeys(checkCovers);
  if (!apiKey) {
    process.exitCode = 2;
    return;
  }
  const { output, turns } = await planWithAgent(apiKey, brief, reply);
  process.stderr.write(
    `${JSON.stringify({ model: planningModel, turns }, null, 2)}\n`
  );
  if (checkCovers) {
    const report = await checkParisCovers(output.result);
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
    if (report.issues.length) {
      process.exitCode = 1;
    }
    return;
  }
  process.stdout.write(`${JSON.stringify(output, null, 2)}\n`);
}

main().catch((error: unknown) => {
  const status =
    error instanceof Error &&
    "status" in error &&
    typeof error.status === "number"
      ? `HTTP ${error.status}`
      : "no valid output";
  const reason =
    error instanceof z.ZodError
      ? "Check the brief, previous JSON and number of answers."
      : status;
  process.stderr.write(`Preview failed (${reason}). No board was saved.\n`);
  process.exitCode = 1;
});
