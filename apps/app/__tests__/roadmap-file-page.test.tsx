import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import RoadmapFilePage from "@/app/roadmap-file/page";
import { chooseLocalRoadmap } from "@/lib/roadmaps/local-roadmap";
import { confirmFile } from "@/lib/roadmaps/roadmap-access";

vi.mock("@/lib/roadmaps/roadmap-access", () => ({ confirmFile: vi.fn() }));

vi.mock("@/lib/auth/client", () => ({ getToken: async () => "test-token" }));
const host = vi.hoisted(() => vi.fn());
vi.mock("next/headers", () => ({ headers: () => ({ get: host }) }));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("404");
  },
}));
vi.mock("@/lib/roadmaps/local-roadmap", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/roadmaps/local-roadmap")>()),
  chooseLocalRoadmap: vi.fn(),
}));

const setupCard = /Current focus 1.1 — Setup 1/;
const origin = "http://127.0.0.1:3005";
const ready = {
  status: "ready",
  name: "work.md",
  bytes: new TextEncoder().encode("# Example\n## Phase 1 — A\n### 1.1 — Test")
    .buffer,
} as const;

beforeEach(() => {
  vi.stubEnv("NODE_ENV", "development");
  vi.stubEnv("VERCEL", undefined);
  vi.stubEnv("TRELLIX_LOCAL_ROADMAP_ORIGIN", origin);
  vi.stubEnv("TRELLIX_ROADMAP_TRIAL", undefined);
  vi.stubGlobal("showOpenFilePicker", vi.fn());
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
  vi.stubGlobal("showOpenFilePicker", vi.fn());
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
  fireEvent.click(screen.getByText("Open with refresh"));
  expect(await screen.findByText("work.md")).toBeVisible();
  expect(chooseLocalRoadmap).toHaveBeenCalledWith(origin);
  fireEvent.click(screen.getByText("Refresh preview"));
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "The file could not be found."
  );
  expect(screen.queryByText("Refresh preview")).toBeNull();
  expect(screen.getByText("Example")).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Clear selection" }));
  fireEvent.click(screen.getByText("Open with refresh"));
  expect(await screen.findByText("Selection cancelled.")).toBeVisible();
  expect(reread).toHaveBeenCalledTimes(1);
});

it("clears the selection without another read", async () => {
  const reread = vi.fn();
  vi.mocked(chooseLocalRoadmap).mockResolvedValue({ ...ready, reread });
  render(await RoadmapFilePage());
  fireEvent.click(screen.getByText("Open with refresh"));
  fireEvent.click(
    await screen.findByRole("button", { name: "Clear selection" })
  );
  expect(screen.queryByText("work.md")).toBeNull();
  expect(screen.queryByText("Example")).toBeNull();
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
  fireEvent.click(screen.getByText("Open with refresh"));
  expect(await screen.findByText("Project plan")).toBeVisible();
  const card = screen.getByRole("button", {
    name: setupCard,
  });
  expect(card).toHaveTextContent("First incomplete task");
  expect(screen.getByText("No features yet.")).toBeVisible();
  expect(card).toHaveTextContent("1 / 2 tasks");
  expect(screen.getByRole("region", { name: "To Do Later" })).toBeVisible();
  fireEvent.click(card);
  expect(screen.getByText("bold").tagName).toBe("STRONG");
  expect(screen.getByText("code").tagName).toBe("CODE");
  expect(screen.getByRole("link")).toHaveAttribute(
    "href",
    "https://example.org/guide"
  );
  expect(screen.getByText("(docs/file.md)")).toBeVisible();
  expect(screen.queryByRole("checkbox")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Close" }));
  fireEvent.click(screen.getByText("Refresh preview"));
  await screen.findAllByText("2 / 2 tasks");
  expect(screen.queryByText("First incomplete task")).toBeNull();
  fireEvent.click(screen.getByText("Refresh preview"));
  expect(await screen.findByRole("alert")).toBeVisible();
  expect(screen.getByText("Project plan")).toBeVisible();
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
  fireEvent.click(screen.getByText("Open with refresh"));
  expect(await screen.findByText("Review 1 parsing warning")).toBeVisible();
  expect(container.querySelector("img,script")).toBeNull();
});

function paste(value: string) {
  fireEvent.change(screen.getByRole("textbox", { name: "Paste Markdown" }), {
    target: { value },
  });
  fireEvent.click(screen.getByText("Preview board"));
}

it("replaces a file with a paste, preserving progress, order and a unique focus without network calls", async () => {
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  const contents = source.replace(
    "## Phase 2",
    "#### Verify\n- [ ] Another\n### 1.2 — Empty\n### 1.3 — Last\n- [ ] Other\n## Phase 2"
  );
  const file = new File([contents], "Roadmap.md");
  Object.assign(file, {
    arrayBuffer: async () => new TextEncoder().encode(contents).buffer,
  });
  render(await RoadmapFilePage());
  fireEvent.change(screen.getByLabelText("Markdown file"), {
    target: { files: [file] },
  });
  const phase = await screen.findByRole("region", { name: "Phase 1 — Start" });
  const cards = within(phase).getAllByRole("button");
  expect(cards).toHaveLength(3);
  expect(cards[0]).toHaveTextContent("1 / 3 tasks33%");
  expect(cards[0]).toHaveTextContent("First incomplete taskUnsafe");
  expect(cards[1]).toHaveTextContent("No tasks");
  expect(cards[2]).not.toHaveTextContent("First incomplete task");
  expect(screen.queryByText("Refresh preview")).toBeNull();
  fireEvent.click(screen.getByText("Paste Markdown"));
  paste(contents.replace("[ ] [Unsafe]", "[x] [Unsafe]"));
  expect(within(phase).getAllByRole("button")).toHaveLength(3);
  expect(cards[0]).toHaveTextContent("2 / 3 tasks67%");
  expect(cards[0]).toHaveTextContent("First incomplete taskAnother");
  fireEvent.click(
    within(screen.getByRole("region", { name: "To Do Later" })).getByRole(
      "button"
    )
  );
  expect(
    within(screen.getByRole("dialog")).getByText("Deferred")
  ).toBeVisible();
  expect(fetch).not.toHaveBeenCalled();
});

it("keeps the board visible on structural errors and checks UTF-8 byte size for paste", async () => {
  render(await RoadmapFilePage());
  paste(source);
  fireEvent.click(screen.getByText("Paste Markdown"));
  paste(
    source.replace("## Phase 2", "### Forgot numbering\n- [ ] Lost\n## Phase 2")
  );
  expect(screen.getByRole("alert")).toHaveTextContent("Line 9");
  expect(screen.getByRole("alert")).toHaveTextContent("Forgot numbering");
  expect(screen.getByRole("alert")).toHaveTextContent("### 1.1");
  expect(screen.getByText("Project plan")).toBeVisible();
  paste("é".repeat(524_289));
  expect(screen.getByRole("alert")).toHaveTextContent("1 MiB");
  expect(screen.getByText("Project plan")).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Clear selection" }));
  expect(screen.queryByText("Project plan")).toBeNull();
  expect(screen.getByRole("textbox")).toHaveValue("");
});

it("does not highlight a feature when current focus is ambiguous", async () => {
  render(await RoadmapFilePage());
  paste(
    source.replace(
      "## Phase 2",
      "### 1.1 — Same number\n- [ ] Other\n## Phase 2"
    )
  );
  expect(screen.queryByText("First incomplete task")).toBeNull();
  expect(screen.queryByText("Current focus")).toBeNull();
  expect(
    screen.getByText("Current focus does not identify one unique feature.")
  ).toBeVisible();
});

it("supports browsers without a reusable file picker and never guesses a missing focus", async () => {
  vi.stubGlobal("showOpenFilePicker", undefined);
  render(await RoadmapFilePage());
  expect(screen.queryByText("Open with refresh")).toBeNull();
  expect(
    screen.getByRole("button", { name: "Choose Markdown file" })
  ).toBeEnabled();
  paste(source.replace("**Current focus — 1.1 Setup**", ""));
  expect(screen.getByText("1.1 — Setup")).toBeVisible();
  expect(screen.queryByText("First incomplete task")).toBeNull();
  expect(screen.queryByText("Current focus")).toBeNull();
});

it("rejects unsupported file extensions and oversized files before reading", async () => {
  render(await RoadmapFilePage());
  const arrayBuffer = vi.fn();
  const input = screen.getByLabelText("Markdown file");
  fireEvent.change(input, {
    target: { files: [{ name: "notes.txt", arrayBuffer, size: 25 }] },
  });
  expect(await screen.findByRole("alert")).toHaveTextContent("Choose one .md");
  fireEvent.change(input, {
    target: { files: [{ name: "notes.md", arrayBuffer, size: 1_048_577 }] },
  });
  await screen.findByText("Use Markdown no larger than 1 MiB.");
  expect(arrayBuffer).not.toHaveBeenCalled();
});

it("requires a workspace and explicit confirmation, then retries an unchanged import with the same request ID", async () => {
  const workspaceId = crypto.randomUUID();
  const rows = [
    { id: workspaceId, name: "Personal" },
    { id: crypto.randomUUID(), name: "Work" },
  ];
  vi.stubEnv("NEXT_PUBLIC_API_URL", "http://127.0.0.1:3001");
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(Response.json(rows))
    .mockResolvedValueOnce(Response.json({}, { status: 503 }))
    .mockResolvedValueOnce(Response.json({}, { status: 503 }));
  vi.stubGlobal("fetch", fetch);
  render(await RoadmapFilePage());
  paste(source);
  expect(fetch).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText("Import board"));
  const select = await screen.findByRole("combobox");
  const submit = screen.getByText("Create editable board");
  expect(submit).toBeDisabled();
  fireEvent.change(select, { target: { value: workspaceId } });
  expect(fetch).toHaveBeenCalledTimes(1);
  fireEvent.click(submit);
  expect(await screen.findByRole("alert")).toHaveTextContent("Try again");
  fireEvent.click(submit);
  await screen.findByRole("alert");
  const first = fetch.mock.calls[1][1];
  expect(first.method).toBe("POST");
  expect(first.body).toEqual(fetch.mock.calls[2][1].body);
  expect(JSON.parse(first.body)).toMatchObject({
    workspaceId,
    name: "Project plan",
  });
  expect(Object.keys(JSON.parse(first.body)).sort()).toEqual([
    "lists",
    "name",
    "requestId",
    "workspaceId",
  ]);
});

it("refuses to send board data or workspace requests to a hosted API", async () => {
  vi.stubEnv("NEXT_PUBLIC_API_URL", "https://example.invalid");
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  render(await RoadmapFilePage());
  paste(source);
  fireEvent.click(screen.getByText("Import board"));
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "requires a local"
  );
  expect(fetch).not.toHaveBeenCalled();
});

it("refreshes changed files and keeps the destination until fresh confirmation", async () => {
  vi.stubEnv("TRELLIX_ROADMAP_TRIAL", "1");
  vi.stubEnv("NEXT_PUBLIC_API_URL", "http://127.0.0.1:3001");
  const workspace = {
    id: crypto.randomUUID(),
    ownerId: crypto.randomUUID(),
    name: "Work",
  };
  const fetch = vi
    .fn()
    .mockImplementation(async () =>
      Response.json([
        workspace,
        { ...workspace, id: crypto.randomUUID(), name: "Personal" },
      ])
    );
  vi.stubGlobal("fetch", fetch);
  const handle: FileSystemFileHandle = {
    kind: "file",
    name: ready.name,
    getFile: vi.fn(),
    isSameEntry: vi.fn(),
    createWritable: vi.fn(),
  };
  vi.mocked(chooseLocalRoadmap).mockResolvedValue({
    ...ready,
    handle,
    reread: vi.fn(),
  });
  const updated = snapshot(source);
  vi.mocked(confirmFile)
    .mockResolvedValueOnce({ status: "changed", bytes: updated.bytes })
    .mockResolvedValueOnce({ status: "existing", id: "existing-board" });
  render(await RoadmapFilePage());
  fireEvent.click(screen.getByText("Choose roadmap"));
  fireEvent.click(await screen.findByText("Save board"));
  const select = await screen.findByLabelText("Workspace");
  expect(screen.getByLabelText("Board name")).toHaveValue("Example");
  expect(screen.getByLabelText("Create editable copy")).not.toBeChecked();
  fireEvent.change(select, { target: { value: workspace.id } });
  fireEvent.change(screen.getByLabelText("Board name"), {
    target: { value: "My project" },
  });
  fireEvent.click(screen.getByText("Connect board"));
  expect(
    await screen.findByText("The file changed.", { exact: false })
  ).toBeVisible();
  expect(screen.getByText("Project plan")).toBeVisible();
  expect(confirmFile).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByText("Save board"));
  expect(await screen.findByLabelText("Workspace")).toHaveValue(workspace.id);
  expect(screen.getByLabelText("Board name")).toHaveValue("My project");
  fireEvent.click(screen.getByText("Connect board"));
  expect(
    await screen.findByRole("link", { name: "Open board" })
  ).toHaveAttribute("href", "/b/existing-board");
  expect(vi.mocked(confirmFile).mock.calls[1][1].bytes).toBe(updated.bytes);
  fireEvent.click(screen.getByText("Cancel"));
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(handle.createWritable).not.toHaveBeenCalled();
});
