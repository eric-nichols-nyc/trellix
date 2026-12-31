import { z } from "zod";

const SECRET_PLACEHOLDER = /<your_|your_api_secret/i;
const KEY_PLACEHOLDER = /<your_|your_api_key/i;
const URL_PLACEHOLDER = /<your_|your_api_key|your_api_secret/i;

/**
 * Validates env at boot so missing production variables fail fast with a clear message.
 * Keep keys in sync with `.env.example` when you add new configuration.
 */
const envSchema = z
  .object({
    NODE_ENV: z.string().optional(),
    TRELLIX_ROADMAP_TRIAL: z.enum(["0", "1"]).optional(),
    NEON_AUTH_BASE_URL: z
      .url({ protocol: /^https$/ })
      .refine((url) => url.endsWith("/auth")),
    APP_ORIGIN: z
      .url({ protocol: /^https?$/ })
      .refine((url) => new URL(url).origin === url),
    TRELLIX_LOCAL_ROADMAP_ORIGIN: z
      .string()
      .regex(/^http:\/\/(localhost|127\.0\.0\.1|\[::1\]):\d+$/)
      .optional(),
    DATABASE_URL: z.string().min(1, "required"),
    CLOUDINARY_URL: z.string().optional(),
    CLOUDINARY_CLOUD_NAME: z.string().optional(),
    CLOUDINARY_API_KEY: z.string().optional(),
    CLOUDINARY_API_SECRET: z.string().optional(),
    UNSPLASH_ACCESS_KEY: z.string().optional(),
    OPEN_AI_KEY: z.string().optional(),
    OPENAI_API_KEY: z.string().optional(),
    PLANNING_UNMETERED_OWNER_ID: z.union([z.uuid(), z.literal("")]).optional(),
    PLANNING_DAILY_CENTS: z.coerce
      .number()
      .int()
      .min(0)
      .max(100_000)
      .optional(),
    PLANNING_WEB_SEARCH: z.enum(["true", "false"]).optional(),
    PORT: z.string().optional(),
    VERCEL: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    const url = data.CLOUDINARY_URL?.trim();
    const triple =
      Boolean(data.CLOUDINARY_CLOUD_NAME?.trim()) &&
      Boolean(data.CLOUDINARY_API_KEY?.trim()) &&
      Boolean(data.CLOUDINARY_API_SECRET?.trim());
    if (!(url || triple)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message:
          "set CLOUDINARY_URL or CLOUDINARY_CLOUD_NAME + CLOUDINARY_API_KEY + CLOUDINARY_API_SECRET",
        path: ["CLOUDINARY_URL"],
      });
    }

    const placeholderHint =
      "Replace template text with values from Cloudinary Console → Dashboard (or Settings → API Keys).";
    if (
      url &&
      (URL_PLACEHOLDER.test(url) || (url.includes("<") && url.includes(">")))
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `CLOUDINARY_URL still looks like a doc example (${placeholderHint})`,
        path: ["CLOUDINARY_URL"],
      });
    }
    const apiKey = data.CLOUDINARY_API_KEY?.trim();
    const apiSecret = data.CLOUDINARY_API_SECRET?.trim();
    if (apiKey && KEY_PLACEHOLDER.test(apiKey)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `CLOUDINARY_API_KEY is a placeholder (${placeholderHint})`,
        path: ["CLOUDINARY_API_KEY"],
      });
    }
    if (apiSecret && SECRET_PLACEHOLDER.test(apiSecret)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `CLOUDINARY_API_SECRET is a placeholder (${placeholderHint})`,
        path: ["CLOUDINARY_API_SECRET"],
      });
    }
  });

export type ValidatedEnv = z.infer<typeof envSchema>;

export function validateEnv(
  config: Record<string, unknown>
): Record<string, unknown> {
  const parsed = envSchema.safeParse(config);
  if (!parsed.success) {
    const lines = parsed.error.issues.map(
      (i) => `  - ${i.path.join(".") || "(root)"}: ${i.message}`
    );
    throw new Error(
      `Invalid environment:\n${lines.join("\n")}\n\nCopy apps/api/.env.example → apps/api/.env and fill values; mirror keys in Vercel → Project → Settings → Environment Variables.`
    );
  }
  return config;
}
