// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { revision } from "@/lib/roadmaps/roadmap-access";
import { syncFromFile, syncSummary } from "@/lib/roadmaps/sync-roadmap";

const { lookup, token } = vi.hoisted(() => ({
  lookup: vi.fn(),
  token: vi.fn(),
}));
vi.mock("@/lib/auth/client", () => ({ getToken: token }));
vi.mock("@/lib/roadmaps/roadmap-access", async (original) => ({
  ...(await original<typeof import("@/lib/roadmaps/roadmap-access")>()),
  rememberedHandle: lookup,
}));
const origin = "http://localhost:3005";
const scope = { ownerId: "owner", workspaceId: "workspace", boardId: "board" };
const saved = {
  filename: "Roadmap.md",
  revision: "a".repeat(64),
  syncedAt: null,
};
const text =
  "# Title\n**Current focus — 1.1**\n## Phase 1 — Start\n### 1.1 — First\n- [x] Test";
const file = (source = text) => new File([source], saved.filename);
const getFile = vi.fn();
const permission = vi.fn();
const send = vi.fn();
const sync = () => syncFromFile(origin, scope, saved);

beforeEach(() => {
  vi.stubEnv("NODE_ENV", "development");
  vi.stubEnv("NEXT_PUBLIC_API_URL", "http://localhost:3001");
  const page = { location: { origin }, isSecureContext: true };
  vi.stubGlobal("window", Object.assign(page, { top: page }));
  vi.stubGlobal("fetch", send);
  lookup.mockResolvedValue({ getFile, queryPermission: permission });
  token.mockResolvedValue("test");
  permission.mockResolvedValue("granted");
  getFile.mockResolvedValue(file());
});
afterEach(() => {
  vi.resetAllMocks();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it("reads the confirmed handle twice and sends just the projection and revision checks", async () => {
  const summary = {
    added: 1,
    updated: 2,
    focusChanged: true,
    syncedAt: "2026-12-31T12:00:00.000Z",
  };
  send.mockResolvedValue(Response.json(summary));
  const result = await sync();
  expect(result).toEqual({ status: "saved", ...summary });
  expect(syncSummary(summary)).toContain("1 added, 2 updated");
  expect(lookup).toHaveBeenCalledWith(scope);
  expect(permission.mock.calls).toEqual([
    [{ mode: "read" }],
    [{ mode: "read" }],
  ]);
  expect(getFile).toHaveBeenCalledTimes(2);
  expect(send).toHaveBeenCalledTimes(1);
  const [url, options] = send.mock.calls[0];
  expect(url).toBe("http://localhost:3001/api/roadmaps/board/sync");
  const body = JSON.parse(options.body);
  expect(body).toEqual({
    filename: saved.filename,
    baseRevision: saved.revision,
    baseSyncedAt: null,
    revision: await revision(await file().arrayBuffer()),
    focus: "1.1",
    lists: expect.any(Array),
  });
  expect(body.lists[0].cards[0].checklists[0].items[0]).toMatchObject({
    name: "Test",
    completed: true,
  });
});

it("requires reconnection for missing storage or an unreadable handle without submitting anything", async () => {
  lookup.mockResolvedValueOnce(undefined);
  expect(await sync()).toEqual({ status: "restore" });
  permission.mockResolvedValueOnce("denied");
  expect(await sync()).toEqual({ status: "restore" });
  expect(getFile).not.toHaveBeenCalled();
  getFile.mockRejectedValueOnce(new DOMException("private", "NotFoundError"));
  expect(await sync()).toEqual({ status: "restore" });
  expect(send).not.toHaveBeenCalled();
});

it("does not send a file changed while waiting for authentication", async () => {
  token.mockImplementationOnce(() => {
    getFile.mockResolvedValue(file(`${text} changed`));
    return "test";
  });
  await expect(sync()).rejects.toThrow("file changed");
  expect(send).not.toHaveBeenCalled();
});

it("rejects invalid headings, unresolved focus and hosted access before submission", async () => {
  getFile
    .mockResolvedValueOnce(file("# Title\n##Bad"))
    .mockResolvedValueOnce(file(text.replace("focus — 1.1", "focus — 1.2")));
  await expect(sync()).rejects.toThrow("heading");
  await expect(sync()).rejects.toThrow("Current focus");
  vi.stubEnv("NODE_ENV", "production");
  expect(await sync()).toEqual({ status: "restore" });
  expect(getFile).toHaveBeenCalledTimes(2);
  expect(send).not.toHaveBeenCalled();
});

it("shows the affected task from the API error envelope and never reports a failed save as success", async () => {
  send
    .mockResolvedValueOnce(
      Response.json(
        {
          response: { message: "Could not match Test. Restore it and retry." },
        },
        { status: 409 }
      )
    )
    .mockResolvedValueOnce(new Response(null, { status: 500 }));
  await expect(sync()).rejects.toThrow("Could not match Test");
  await expect(sync()).rejects.toThrow("Try again");
});
