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
  fireEvent.click(screen.getByText("Check access again"));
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
