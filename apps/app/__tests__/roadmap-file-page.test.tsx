import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import RoadmapFilePage from "@/app/roadmap-file/page";
import { chooseLocalRoadmap } from "@/lib/roadmaps/local-roadmap";

const host = vi.hoisted(() => vi.fn());
vi.mock("next/headers", () => ({ headers: () => ({ get: host }) }));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("404");
  },
}));
vi.mock("@/lib/roadmaps/local-roadmap", () => ({
  chooseLocalRoadmap: vi.fn(),
}));

const origin = "http://127.0.0.1:3005";
const ready = {
  status: "ready",
  name: "work.md",
  bytes: new ArrayBuffer(12),
} as const;

beforeEach(() => {
  vi.stubEnv("NODE_ENV", "development");
  vi.stubEnv("VERCEL", undefined);
  vi.stubEnv("TRELLIX_LOCAL_ROADMAP_ORIGIN", origin);
  host.mockReturnValue("127.0.0.1:3005");
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

it.each([
  undefined,
  "https://trellix.example",
  "http://localhost.evil:3005",
  "http://127.0.0.1:70000",
  "http://localhost:3005/path",
])("hides the route for configuration %s", async (value) => {
  vi.stubEnv("TRELLIX_LOCAL_ROADMAP_ORIGIN", value);
  await expect(RoadmapFilePage()).rejects.toThrow("404");
  expect(host).not.toHaveBeenCalled();
});

it("blocks production even when configured with a loopback origin", async () => {
  vi.stubEnv("NODE_ENV", "production");
  await expect(RoadmapFilePage()).rejects.toThrow("404");
});

it("blocks Vercel even with local development settings", async () => {
  vi.stubEnv("VERCEL", "1");
  await expect(RoadmapFilePage()).rejects.toThrow("404");
});

it("blocks a different host", async () => {
  host.mockReturnValue("trellix.example");
  await expect(RoadmapFilePage()).rejects.toThrow("404");
});

it("requires a gesture and drops an inaccessible handle before reselection", async () => {
  const reread = vi.fn().mockResolvedValue({ status: "missing" });
  vi.mocked(chooseLocalRoadmap)
    .mockResolvedValueOnce({ ...ready, reread })
    .mockResolvedValueOnce({ status: "cancelled" });
  render(await RoadmapFilePage());
  expect(chooseLocalRoadmap).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText("Choose Markdown file"));
  expect(await screen.findByText("work.md")).toBeVisible();
  expect(chooseLocalRoadmap).toHaveBeenCalledWith(origin);
  fireEvent.click(screen.getByText("Refresh preview"));
  expect(
    await screen.findByText(
      "The file could not be found. Choose it again at its new location."
    )
  ).toBeVisible();
  expect(screen.queryByText("work.md")).toBeNull();
  fireEvent.click(screen.getByText("Choose Markdown file"));
  expect(await screen.findByText("Selection cancelled.")).toBeVisible();
  expect(reread).toHaveBeenCalledTimes(1);
});

it("clears the selection without another read", async () => {
  const reread = vi.fn();
  vi.mocked(chooseLocalRoadmap).mockResolvedValue({ ...ready, reread });
  render(await RoadmapFilePage());
  fireEvent.click(screen.getByText("Choose Markdown file"));
  fireEvent.click(await screen.findByText("Clear selection"));
  expect(screen.getByRole("status")).toHaveTextContent("No file selected.");
  expect(reread).not.toHaveBeenCalled();
});

const source = `# Project plan
**Current focus — 1.1 Setup**
## Phase 1 — Start
### 1.1 — Setup
Try **bold** and \`code\`. [Guide](https://example.org/guide) [Local](docs/file.md)
#### Build
- [x] Test
- [ ] [Unsafe](javascript:alert(1))
## Phase 2 — Later
## To Do Later
- [ ] Deferred`;

function snapshot(markdown: string) {
  return { ...ready, bytes: new TextEncoder().encode(markdown).buffer };
}

it("previews in memory and refreshes without writing or contacting a server", async () => {
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  const reread = vi
    .fn()
    .mockResolvedValueOnce(
      snapshot(source.replace("[ ] [Unsafe]", "[x] [Unsafe]"))
    )
    .mockResolvedValueOnce(snapshot("bad document"));
  const file = snapshot(source);
  const original = file.bytes.slice(0);
  vi.mocked(chooseLocalRoadmap).mockResolvedValue({ ...file, reread });
  render(await RoadmapFilePage());
  fireEvent.click(screen.getByText("Choose Markdown file"));
  expect(await screen.findByText("Project plan")).toBeVisible();
  expect(screen.getByText("Current focus").closest("details")).toHaveAttribute(
    "open"
  );
  expect(screen.getByText("No features yet.")).toBeVisible();
  expect(
    screen.getByText("Tasks complete").nextElementSibling
  ).toHaveTextContent("1 / 2");
  expect(screen.getByText("bold").tagName).toBe("STRONG");
  expect(screen.getByText("code").tagName).toBe("CODE");
  expect(screen.getByRole("link")).toHaveAttribute(
    "href",
    "https://example.org/guide"
  );
  expect(screen.getByText("(docs/file.md)")).toBeVisible();
  expect(screen.queryByRole("checkbox")).toBeNull();
  expect(screen.getByText("Deferred")).not.toBeVisible();
  fireEvent.click(screen.getByText("Refresh preview"));
  await screen.findAllByText("2 / 2");
  expect(
    screen.getByText("Tasks complete").nextElementSibling
  ).toHaveTextContent("2 / 2");
  fireEvent.click(screen.getByText("Refresh preview"));
  expect(await screen.findByRole("alert")).toBeVisible();
  expect(screen.queryByText("Project plan")).toBeNull();
  expect(file.bytes).toEqual(original);
  expect(fetch).not.toHaveBeenCalled();
});

it("displays warnings without rendering raw HTML or loading images", async () => {
  const file = snapshot(
    source.replace(
      "Try **bold**",
      "![image](https://example.org/pixel)\n\n<script>throw 1</script>\n\nTry **bold**"
    )
  );
  vi.mocked(chooseLocalRoadmap).mockResolvedValue({ ...file, reread: vi.fn() });
  const { container } = render(await RoadmapFilePage());
  fireEvent.click(screen.getByText("Choose Markdown file"));
  expect(await screen.findByText("Review 1 parsing warning")).toBeVisible();
  expect(container.querySelector("img,script")).toBeNull();
});
