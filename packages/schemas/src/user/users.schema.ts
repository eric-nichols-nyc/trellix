import { z } from "zod";

export const createUserSchema = z.object({
  authUserId: z.uuid(),
  email: z.string().email(),
  firstName: z.string().optional().nullable(),
  lastName: z.string().optional().nullable(),
  imageUrl: z.string().url().optional().nullable(),
});

export const updateUserSchema = createUserSchema.partial().omit({
  authUserId: true,
});

export type CreateUserInput = z.infer<typeof createUserSchema>;
export type UpdateUserInput = z.infer<typeof updateUserSchema>;
