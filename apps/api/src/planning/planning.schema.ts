import { z } from "zod";
import {
  answersSchema,
  briefSchema,
  cardSchema,
  checklistSchema,
  listSchema,
  questionsSchema,
  titleSchema,
} from "../agents/board-planner/schema";

const text = (limit: number) => z.string().trim().min(1).max(limit);
export const decisionSchema = z.strictObject({
  software: z.boolean(),
  research: z.boolean(),
  questions: questionsSchema,
});

const target = z.uuid();
export const changesSchema = z.strictObject({
  changes: z
    .array(
      z.union([
        z.strictObject({ kind: z.literal("addList"), list: listSchema }),
        z.strictObject({ kind: z.literal("renameBoard"), name: titleSchema }),
        z.strictObject({
          kind: z.literal("describeCard"),
          cardId: target,
          description: text(1200),
        }),
        z.strictObject({
          kind: z.literal("addCard"),
          listId: target,
          card: cardSchema,
        }),
        z.strictObject({
          kind: z.literal("addChecklist"),
          cardId: target,
          checklist: checklistSchema,
        }),
        z.strictObject({
          kind: z.literal("rename"),
          id: target,
          name: titleSchema,
        }),
        z.strictObject({ kind: z.literal("archive"), id: target }),
        z.strictObject({
          kind: z.literal("move"),
          cardId: target,
          listId: target,
        }),
      ])
    )
    .min(1)
    .max(12),
});

const revision = z.string().length(64);
const base = { requestId: z.uuid(), workspaceId: z.uuid() };
const editBase = { ...base, personal: z.literal(true).optional() };
export const requestSchema = z.discriminatedUnion("action", [
  z.strictObject({
    ...base,
    action: z.literal("create"),
    prompt: briefSchema,
    answers: answersSchema.optional(),
  }),
  z.strictObject({
    ...base,
    action: z.literal("generate"),
    prompt: briefSchema,
    publicTopic: z
      .string()
      .trim()
      .max(150)
      .regex(/^[\p{L}\p{N} .+#'-]*$/u),
    answers: z
      .array(
        z.strictObject({ index: z.int().min(0).max(1), answer: text(500) })
      )
      .max(2),
  }),
  z.strictObject({
    ...editBase,
    action: z.literal("refine"),
    revision,
    instruction: text(1200),
  }),
  z.strictObject({
    ...editBase,
    action: z.literal("apply"),
    revision,
    proposal: changesSchema,
  }),
  z.strictObject({ ...editBase, action: z.literal("finish") }),
]);
export type PlanningRequest = z.infer<typeof requestSchema>;
export type Changes = z.infer<typeof changesSchema>;
export type Activity =
  | "understanding"
  | "researching"
  | "methodology"
  | "background"
  | "covers"
  | "organizing"
  | "checking"
  | "applying"
  | "saving"
  | "refining";
export type Progress = (activity: Activity) => void;
