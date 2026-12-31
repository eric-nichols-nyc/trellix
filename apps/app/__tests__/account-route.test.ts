// @vitest-environment node
import { afterEach, expect, it, vi } from "vitest";
import { DELETE } from "@/app/api/account/route";

const { getToken, fetchNest } = vi.hoisted(() => ({
  getToken: vi.fn(),
  fetchNest: vi.fn(),
}));
vi.mock("@/lib/auth/server", () => ({ getToken }));
vi.mock("@/lib/api/fetch-nest", () => ({ fetchNest }));

const origin = "https://app.example.test";

function request(from: string) {
  return new Request(`${origin}/api/account`, {
    method: "DELETE",
    headers: { origin: from },
  });
}

afterEach(() => vi.resetAllMocks());

it("does not expose an account transfer endpoint", async () => {
  expect(await import("@/app/api/account/route")).not.toHaveProperty("POST");
});

it("rejects cross-origin deletion before reading credentials", async () => {
  const response = await DELETE(request("https://other.example.test"));
  expect(response.status).toBe(403);
  expect(getToken).not.toHaveBeenCalled();
  expect(fetchNest).not.toHaveBeenCalled();
});

it("requires a Better Auth session", async () => {
  getToken.mockResolvedValue(null);
  expect((await DELETE(request(origin))).status).toBe(401);
  expect(fetchNest).not.toHaveBeenCalled();
});

it("sends only the current bearer and hides the API response", async () => {
  getToken.mockResolvedValue("current");
  fetchNest.mockResolvedValue(Response.json({ internal: "private" }));
  const response = await DELETE(request(origin));
  expect(fetchNest).toHaveBeenCalledExactlyOnceWith("/api/users/me", {
    method: "DELETE",
    headers: { Authorization: "Bearer current" },
  });
  expect(await response.json()).toEqual({ ok: true });
});

it("keeps a rejected deletion private and preserves the status", async () => {
  getToken.mockResolvedValue("current");
  fetchNest.mockResolvedValue(new Response("private details", { status: 409 }));
  const response = await DELETE(request(origin));
  expect(response.status).toBe(409);
  expect(await response.text()).not.toContain("private details");
});
