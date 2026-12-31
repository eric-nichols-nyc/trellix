import { z } from "zod";

const text = (limit: number) => z.string().trim().min(1).max(limit);
export const titleSchema = text(160);
export const checklistSchema = z.strictObject({
  name: titleSchema,
  items: z.array(text(400)).min(1).max(12),
});
export const cardSchema = z.strictObject({
  name: titleSchema,
  description: text(1200),
  checklists: z.array(checklistSchema).max(4),
});
const listOf = <T extends z.ZodType>(card: T) =>
  z.strictObject({
    name: titleSchema,
    cards: z.array(card).min(1).max(10),
  });
export const listSchema = listOf(cardSchema);
export const planSchema = z
  .strictObject({
    name: titleSchema,
    lists: z.array(listSchema).min(1).max(10),
  })
  .refine((board) => board.lists.flatMap((list) => list.cards).length <= 40);

export type Plan = z.infer<typeof planSchema>;

export const briefSchema = text(4000);
const questionText = text(240);
const answerSchema = text(500);
export const answersSchema = z
  .array(z.strictObject({ question: questionText, answer: answerSchema }))
  .min(1)
  .max(2);
export type Answers = z.infer<typeof answersSchema>;

export const questionsSchema = z
  .array(
    z.strictObject({
      question: questionText,
      choices: z.array(titleSchema).min(2).max(5),
    })
  )
  .max(2);

const clarification = z.strictObject({
  kind: z.literal("questions"),
  questions: questionsSchema.min(1),
});
const photoSearch = z
  .string()
  .trim()
  .nullable()
  .describe(
    "Public visual Unsplash search phrase of 2 to 60 characters, or null to skip."
  );
// Only the creation agent selects photos. Chat edits use the plain card schema.
const visualCard = cardSchema.extend({ coverSearch: photoSearch });
const plan = z.strictObject({
  kind: z.literal("plan"),
  board: planSchema.safeExtend({
    lists: z.array(listOf(visualCard)).min(1).max(10),
  }),
  backgroundSearch: photoSearch,
});
export const agentOutputSchema = z.strictObject({
  result: z.union([clarification, plan]),
});
export const planOutputSchema = z.strictObject({ result: plan });

export function answerQuestions(previous: unknown, answers: string[]) {
  const { result } = z.strictObject({ result: clarification }).parse(previous);
  const values = z
    .array(answerSchema)
    .length(result.questions.length)
    .parse(answers);
  return result.questions.map(({ question }, index) => ({
    question,
    answer: values[index],
  }));
}
