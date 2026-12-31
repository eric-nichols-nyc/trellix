import { z } from "zod";

export const env = z
  .object({
    NEON_AUTH_BASE_URL: z
      .url({ protocol: /^https$/ })
      .refine((url) => url.endsWith("/auth")),
    NEON_AUTH_COOKIE_SECRET: z.string().min(32),
    API_URL: z.url({ protocol: /^https?$/ }),
    NEXT_PUBLIC_API_URL: z.union([
      z.url({ protocol: /^https?$/ }),
      z.literal("/backend"),
    ]),
  })
  .parse(process.env);
