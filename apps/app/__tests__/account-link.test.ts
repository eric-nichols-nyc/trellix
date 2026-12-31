// @vitest-environment node
import { NextRequest } from "next/server";
import { afterEach, expect, it, vi } from "vitest";
import { POST } from "@/app/api/account/route";

const { getToken, fetchNest } = vi.hoisted(() => ({
  getToken: vi.fn(),
  fetchNest: vi.fn(),
}));
vi.mock("@/lib/auth/server", () => ({ getToken }));
vi.mock("@/lib/api/fetch-nest", () => ({ fetchNest }));

const origin = "https://app.example.test";

function request(from: string, cookie = "__session=previous") {
  return new NextRequest(`${origin}/api/account`, {
    method: "POST",
    headers: { origin: from, cookie },
  });
}

afterEach(() => vi.resetAllMocks());

it("rejects cross-origin links before reading either proof", async () => {
  const response = await POST(request("https://other.example.test"));
  expect(response.status).toBe(403);
  expect(getToken).not.toHaveBeenCalled();
  expect(fetchNest).not.toHaveBeenCalled();
});

it("requires both sessions before contacting Nest", async () => {
  expect((await POST(request(origin, "other=value"))).status).toBe(401);
  expect(getToken).not.toHaveBeenCalled();
  getToken.mockResolvedValue(null);
  expect((await POST(request(origin))).status).toBe(401);
  expect(fetchNest).not.toHaveBeenCalled();
});

it("sends only the two session proofs and returns no credentials", async () => {
  getToken.mockResolvedValue("current");
  fetchNest.mockResolvedValue(Response.json({ internal: "private" }));
  const response = await POST(request(origin, "__session=previous; other=x"));
  expect(fetchNest).toHaveBeenCalledExactlyOnceWith("/api/users/link", {
    method: "POST",
    headers: {
      Authorization: "Bearer current",
      "X-Legacy-Session": "previous",
    },
  });
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ ok: true });
});

it("keeps a rejected link private and preserves the conflict status", async () => {
  getToken.mockResolvedValue("current");
  fetchNest.mockResolvedValue(new Response("private details", { status: 409 }));
  const response = await POST(request(origin));
  expect(response.status).toBe(409);
  expect(await response.text()).not.toContain("private details");
});
