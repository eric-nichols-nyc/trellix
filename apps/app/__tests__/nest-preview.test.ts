import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { GET } from "@/app/api/backend-health/route";
import { fetchNest } from "@/lib/api/fetch-nest";

const { config, request } = vi.hoisted(() => ({
  config: {
    API_URL: "https://nest.example.test",
    NEXT_PUBLIC_API_URL: "/backend",
  },
  request: { host: "review.example.test" },
}));
vi.mock("@/env", () => ({ env: config }));
vi.mock("next/headers", () => ({
  headers: () => new Headers({ host: request.host }),
  cookies: () =>
    new Map([
      ["_vercel_jwt", { value: "preview-session" }],
      ["other", { value: "private" }],
    ]),
}));
const upstream = vi.fn<typeof fetch>();

beforeEach(() => {
  config.NEXT_PUBLIC_API_URL = "/backend";
  request.host = "review.example.test";
  vi.stubEnv("VERCEL_BRANCH_URL", request.host);
  vi.stubGlobal("fetch", upstream);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  upstream.mockReset();
});

it("routes the bearer token and only the deployment session through the trusted preview", async () => {
  upstream.mockResolvedValue(Response.json({ status: "ok" }));
  await fetchNest("/api/workspaces/mine", {
    headers: { authorization: "Bearer test" },
  });
  const [url, options] = upstream.mock.calls[0];
  expect(url).toBe("https://review.example.test/backend/api/workspaces/mine");
  expect(options?.redirect).toBe("error");
  const sent = new Headers(options?.headers);
  expect(sent.get("cookie")).toBe("_vercel_jwt=preview-session");
  expect(sent.get("authorization")).toBe("Bearer test");
});
it("rejects a spoofed preview host before forwarding credentials", async () => {
  request.host = "other.example.test";
  await expect(fetchNest("/api/users/me")).rejects.toThrow(
    "Unrecognized preview origin"
  );
  expect(upstream).not.toHaveBeenCalled();
});
it("keeps normal server requests direct and free of preview cookies", async () => {
  config.NEXT_PUBLIC_API_URL = config.API_URL;
  upstream.mockResolvedValue(Response.json({ status: "ok" }));
  const result = await GET();
  expect(await result.json()).toEqual({ ok: true, backend: { status: "ok" } });
  const [url, options] = upstream.mock.calls[0];
  expect(url).toBe("https://nest.example.test/api/health");
  expect(new Headers(options?.headers).has("cookie")).toBe(false);
});
it("rejects login pages and malformed health responses", async () => {
  for (const response of [
    new Response("<html>Sign in</html>"),
    Response.json({}),
    new Response(null, { status: 401 }),
  ]) {
    upstream.mockResolvedValueOnce(response);
    const result = await GET();
    expect(result.status).toBe(502);
    expect((await result.json()).ok).toBe(false);
  }
});
