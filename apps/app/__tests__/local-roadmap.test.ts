// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { chooseLocalRoadmap } from "@/lib/roadmaps/local-roadmap";

const local = "http://localhost:3005";
const picker = vi.fn();
function browser(origin = "http://localhost:3005", secure = true) {
  const page = {
    location: { origin },
    isSecureContext: secure,
    showOpenFilePicker: picker,
  };
  vi.stubGlobal("window", Object.assign(page, { top: page }));
}

function handle(text = "first", name = "Roadmap.md") {
  return { name, getFile: vi.fn(async () => new File([text], name)) };
}

beforeEach(() => {
  vi.stubEnv("NODE_ENV", "development");
  browser();
});

afterEach(() => {
  picker.mockReset();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it("defaults to disabled and rejects a local claim in a production build", async () => {
  expect(await chooseLocalRoadmap()).toEqual({ status: "unavailable" });
  vi.stubEnv("NODE_ENV", "production");
  expect(await chooseLocalRoadmap(local)).toEqual({ status: "unavailable" });
  expect(picker).not.toHaveBeenCalled();
});

it.each([
  "https://trellix.example",
  "http://localhost.example:3005",
  "http://localhost:3006",
])("refuses the picker on %s even with opt-in", async (origin) => {
  browser(origin);
  expect(await chooseLocalRoadmap(local)).toEqual({ status: "unavailable" });
  expect(picker).not.toHaveBeenCalled();
});

it("blocks insecure contexts and embedded pages", async () => {
  browser(undefined, false);
  expect(await chooseLocalRoadmap(local)).toEqual({ status: "unavailable" });
  browser();
  vi.stubGlobal("window", { ...window, top: {} });
  expect(await chooseLocalRoadmap(local)).toEqual({ status: "unavailable" });
  expect(picker).not.toHaveBeenCalled();
});

it("reports a missing picker without falling back to a path", async () => {
  Object.assign(window, { showOpenFilePicker: undefined });
  expect(await chooseLocalRoadmap(local)).toEqual({ status: "unsupported" });
});

it.each([
  ["AbortError", "cancelled"],
  ["NotAllowedError", "denied"],
  ["SecurityError", "denied"],
])("handles %s without exposing the error message", async (name, status) => {
  picker.mockRejectedValue(new DOMException("private", name));
  expect(await chooseLocalRoadmap(local)).toEqual({ status });
});

it("rejects multiple files and unsupported names before reading", async () => {
  const first = handle();
  const other = handle("", "notes.md.txt");
  picker.mockResolvedValueOnce([first, other]).mockResolvedValueOnce([other]);
  expect(await chooseLocalRoadmap(local)).toEqual({
    status: "invalid-selection",
  });
  expect(await chooseLocalRoadmap(local)).toEqual({
    status: "invalid-selection",
  });
  expect(first.getFile).not.toHaveBeenCalled();
  expect(other.getFile).not.toHaveBeenCalled();
});

it("bounds file size on every read and preserves exact bytes", async () => {
  const text = "# Café\r\n";
  const file = handle(text);
  picker.mockResolvedValue([file]);
  const result = await chooseLocalRoadmap(local);
  expect(picker).toHaveBeenCalledWith(
    expect.objectContaining({ multiple: false })
  );
  expect(result.status).toBe("ready");
  if (result.status !== "ready") {
    throw new Error("Expected a preview");
  }
  expect(new Uint8Array(result.bytes)).toEqual(new TextEncoder().encode(text));
  file.getFile.mockResolvedValueOnce(
    new File(["x".repeat(1024 * 1024 + 1)], file.name)
  );
  expect(await result.reread()).toEqual({ status: "too-large" });
  file.getFile.mockRejectedValueOnce(new Error("private"));
  expect(await result.reread()).toEqual({ status: "unreadable" });
});

it.each([
  ["NotFoundError", "missing"],
  ["NotAllowedError", "denied"],
])("requires a fresh choice after %s even for an identical copy", async (name, status) => {
  const original = handle();
  const copy = handle();
  picker.mockResolvedValueOnce([original]).mockResolvedValueOnce([copy]);
  const preview = await chooseLocalRoadmap(local);
  if (preview.status !== "ready") {
    throw new Error("Expected a preview");
  }
  original.getFile.mockRejectedValueOnce(new DOMException("private", name));
  expect(await preview.reread()).toEqual({ status });
  expect(picker).toHaveBeenCalledTimes(1);
  expect(await chooseLocalRoadmap(local)).toMatchObject({ status: "ready" });
  expect(await preview.reread()).toEqual({ status });
  expect(original.getFile).toHaveBeenCalledTimes(2);
  expect(copy.getFile).toHaveBeenCalledTimes(1);
});

it.each([
  "prompt",
  "denied",
])("stops before reading when permission becomes %s", async (state) => {
  const file = handle();
  const queryPermission = vi
    .fn()
    .mockResolvedValueOnce("granted")
    .mockResolvedValue(state);
  picker.mockResolvedValue([{ ...file, queryPermission }]);
  const preview = await chooseLocalRoadmap(local);
  if (preview.status !== "ready") {
    throw new Error("Expected a preview");
  }
  expect(await preview.reread()).toEqual({ status: "denied" });
  expect(queryPermission.mock.calls).toEqual([
    [{ mode: "read" }],
    [{ mode: "read" }],
  ]);
  expect(file.getFile).toHaveBeenCalledTimes(1);
  expect(picker).toHaveBeenCalledTimes(1);
});

it("reads a fresh snapshot on demand without reopening the picker", async () => {
  const file = handle("first", "ROADMAP.MARKDOWN");
  picker.mockResolvedValue([file]);
  const preview = await chooseLocalRoadmap(local);
  if (preview.status !== "ready") {
    throw new Error("Expected a preview");
  }
  file.getFile.mockResolvedValueOnce(new File(["second"], file.name));
  const updated = await preview.reread();
  expect(updated.status).toBe("ready");
  if (updated.status === "ready") {
    expect(new TextDecoder().decode(updated.bytes)).toBe("second");
  }
  expect(picker).toHaveBeenCalledTimes(1);
});
