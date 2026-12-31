import { type ExecutionContext, NotFoundException } from "@nestjs/common";
import { ExpressAdapter } from "@nestjs/platform-express";
import express from "express";
import { afterEach, expect, it, vi } from "vitest";
import { roadmapImportSchema } from "./roadmap-connection";
import { LocalImportGuard } from "./roadmap-import.controller";
import { registerImportParser } from "./roadmap-import-parser";

const origin = "http://localhost:3005";
const item = { name: "Verify", completed: true };
const makeInput = (task: object) => ({
  name: "Example",
  workspaceId: crypto.randomUUID(),
  requestId: crypto.randomUUID(),
  lists: [
    {
      name: "Phase 1",
      cards: [
        { name: "1.1 — Test", checklists: [{ name: "Tasks", items: [task] }] },
      ],
    },
  ],
});

afterEach(() => {
  vi.unstubAllEnvs();
});

it("accepts only bounded board content, with no IDs, source handles or owner overrides", () => {
  const valid = makeInput(item);
  expect(roadmapImportSchema.parse(valid)).toEqual(valid);
  for (const invalid of [
    { ...valid, userId: "someone" },
    { ...valid, sourcePath: "private.md" },
    { ...valid, lists: [] },
    makeInput({ ...item, id: crypto.randomUUID() }),
    makeInput({ ...item, name: "a".repeat(4097) }),
    makeInput({ ...item, completed: "yes" }),
  ]) {
    expect(roadmapImportSchema.safeParse(invalid).success).toBe(false);
  }
});

it("requires explicit local configuration, the expected origin, a local socket and development mode", () => {
  vi.stubEnv("NODE_ENV", "development");
  vi.stubEnv("VERCEL", undefined);
  vi.stubEnv("APP_ORIGIN", origin);
  vi.stubEnv("TRELLIX_LOCAL_ROADMAP_ORIGIN", origin);
  const request = {
    headers: { origin, host: "localhost:3001" },
    socket: { remoteAddress: "127.0.0.1" },
  };
  const check = () =>
    new LocalImportGuard().canActivate({
      switchToHttp: () => ({ getRequest: () => request }),
    } as unknown as ExecutionContext);
  expect(check()).toBe(true);
  request.socket.remoteAddress = "192.0.2.1";
  expect(check).toThrow(NotFoundException);
  request.socket.remoteAddress = "::1";
  request.headers.origin = "https://example.invalid";
  expect(check).toThrow(NotFoundException);
  request.headers.origin = origin;
  vi.stubEnv("VERCEL", "1");
  expect(check).toThrow(NotFoundException);
  vi.stubEnv("VERCEL", undefined);
  vi.stubEnv("NODE_ENV", "production");
  expect(check).toThrow(NotFoundException);
  vi.stubEnv("NODE_ENV", "development");
  vi.stubEnv("TRELLIX_LOCAL_ROADMAP_ORIGIN", undefined);
  expect(check).toThrow(NotFoundException);
});

it("parses larger imports without losing Nest's JSON parser on ordinary card edits", async () => {
  const app = express();
  registerImportParser(app);
  const adapter = new ExpressAdapter(app);
  adapter.registerParserMiddleware("", false);
  app.post("/api/roadmaps/import", (req, res) => res.json(req.body));
  app.post("/api/roadmaps/:id/sync", (req, res) => res.json(req.body));
  app.patch("/api/cards/test", (req, res) => res.json(req.body));
  const server = app.listen(0, "127.0.0.1");
  try {
    await new Promise<void>((resolve) => server.once("listening", resolve));
    const address = server.address();
    if (!address || typeof address === "string") {
      throw new Error("Missing local test port");
    }
    const send = async (path: string, method: string, name: string) => {
      const response = await fetch(
        `http://127.0.0.1:${address.port}/api/${path}`,
        {
          method,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name }),
        }
      );
      expect(await response.json()).toEqual({ name });
    };
    await send("roadmaps/import", "POST", "a".repeat(120_000));
    await send("roadmaps/test/sync", "POST", "a".repeat(120_000));
    await send("cards/test", "PATCH", "Edited");
  } finally {
    server.close();
  }
});
