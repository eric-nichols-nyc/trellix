import { createNeonAuth } from "@neon/auth/next/server";
import { cache } from "react";
import { z } from "zod";
import { env } from "@/env";

export const auth = createNeonAuth({
  baseUrl: env.NEON_AUTH_BASE_URL,
  cookies: { secret: env.NEON_AUTH_COOKIE_SECRET },
});

// React's cache shares the token only within the current server render.
export const getToken = cache(async () => {
  // The Next.js SDK exposes /token at runtime but its server type is unknown.
  if (typeof auth.token !== "function") {
    throw new Error("Token endpoint unavailable");
  }
  const result = z
    .object({ data: z.object({ token: z.string().min(1) }).nullish() })
    .parse(await auth.token());
  return result.data?.token ?? null;
});
