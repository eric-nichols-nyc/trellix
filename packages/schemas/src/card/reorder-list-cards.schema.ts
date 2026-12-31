import { z } from "zod";

export const reorderListCardsSchema = z.strictObject({
  cardIds: z.array(z.uuid()).min(1),
  // Only needed when a cross-list drop cannot fit between its neighbors.
  source: z
    .strictObject({
      listId: z.uuid(),
      cardIds: z.array(z.uuid()),
    })
    .optional(),
});

export type ReorderListCardsInput = z.infer<typeof reorderListCardsSchema>;
