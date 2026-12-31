import { z } from "zod";

const title = z.string().trim().min(1).max(512);
const imagePath = z
  .string()
  .max(2048)
  .regex(/^\/images\/[a-zA-Z0-9_./%-]+$/);
const checklist = z.object({
  name: title,
  items: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(4096),
        completed: z.boolean().default(false),
      })
    )
    .max(1000),
});

const templateCardSchema = z
  .object({
    name: title,
    description: z.string().max(16_384).optional(),
    checklists: z.array(checklist).max(100).default([]),
    coverColor: z.string().min(1).optional(),
    coverImage: imagePath.optional(),
    closed: z.boolean().optional(),
    completed: z.boolean().optional(),
    /** ISO-8601 datetime string */
    dueDate: z.string().min(1).optional(),
  })
  .superRefine((val, ctx) => {
    if (val.coverColor !== undefined && val.coverImage !== undefined) {
      ctx.addIssue({
        code: "custom",
        message: "Use only one of coverColor or coverImage per template card",
        path: ["coverImage"],
      });
    }
  });

const templateListSchema = z.object({
  name: title,
  cards: z.array(templateCardSchema).max(500).default([]),
});

const boardDefaultsSchema = z.object({
  backgroundImage: imagePath.optional(),
  backgroundBrightness: z.enum(["light", "dark"]).optional(),
  backgroundBottomColor: z.string().optional(),
  backgroundTopColor: z.string().optional(),
  backgroundColor: z.string().optional(),
});

export const boardTemplateDefinitionSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  description: z.string().optional(),
  board: boardDefaultsSchema.optional(),
  lists: z.array(templateListSchema).max(100),
});

export type BoardTemplateDefinition = z.infer<
  typeof boardTemplateDefinitionSchema
>;
