import { z } from "zod";

/**
 * Body for `POST /api/lists/:listId/cards` (Nest `ListCardsController#create`).
 *
 * **Quick add UI** usually only sends `{ name }`; other fields are optional for
 * richer clients or future forms.
 */
export const createCardSchema = z
  .object({
    /** Card title; required for create. `.trim()` runs as part of validation. */
    name: z.string().min(1, "name is required").trim(),

    description: z.string().optional(),

    /** Midpoint / ordering; server defaults to `Date.now()` when omitted. */
    pos: z.number().finite().optional(),

    checklists: z
      .array(
        z.object({
          name: z.string().trim().min(1).max(512),
          pos: z.number().finite(),
          items: z
            .array(
              z.object({
                name: z.string().trim().min(1).max(4096),
                pos: z.number().finite(),
                completed: z.boolean(),
              })
            )
            .max(1000),
        })
      )
      .max(100)
      .optional(),
    closed: z.boolean().optional(),

    completed: z.boolean().optional(),

    dueDate: z.coerce.date().optional(),

    assigneeId: z.string().uuid().optional(),

    coverColor: z.string().min(1).optional(),
    coverImage: z.string().min(1).optional(),

    shortLink: z.string().min(1).max(64).trim().optional(),
  })
  .superRefine((val, ctx) => {
    if (val.coverColor !== undefined && val.coverImage !== undefined) {
      ctx.addIssue({
        code: "custom",
        message: "Send only one of coverColor or coverImage",
        path: ["coverImage"],
      });
    }
  });

/** Inferred input type — use with `safeParse` / `parse` in the Next app form. */
export type CreateCardInput = z.infer<typeof createCardSchema>;
