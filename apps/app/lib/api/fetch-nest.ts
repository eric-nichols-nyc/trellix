import { cookies, headers } from "next/headers";
import { env } from "@/env";

/** Server-only counterpart of nestPublicBaseUrl. Nest verifies the bearer token in both modes. */
export async function fetchNest(
  path: `/api/${string}`,
  init: RequestInit = {}
) {
  let base = env.API_URL;
  const outgoing = new Headers(init.headers);

  if (env.NEXT_PUBLIC_API_URL === "/backend") {
    // Protected Vercel rewrites need the viewer's Vercel session on the frontend origin.
    // Never send cookies to a host taken directly from a request or through a redirect.
    const host = (await headers()).get("host");
    const frontend = [
      process.env.VERCEL_BRANCH_URL,
      process.env.VERCEL_URL,
    ].find((value) => value && value === host);
    if (!frontend) {
      throw new Error("Unrecognized preview origin");
    }
    base = `https://${frontend}/backend`;
    const session = (await cookies()).get("_vercel_jwt");
    if (session) {
      outgoing.set("cookie", `_vercel_jwt=${session.value}`);
    }
  }

  return fetch(`${base}${path}`, {
    ...init,
    headers: outgoing,
    cache: "no-store",
    redirect: "error",
  });
}
