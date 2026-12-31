import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { RefinementPanel } from "@/app/(workspace)/_components/planning/refinement-panel";
import { WorkspaceShellProvider } from "@/app/(workspace)/_components/workspace-shell-context";
import { HeaderCreateStackedPopover } from "@/app/(workspace)/w/_components/global-header/header-create-stacked-popover";

const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));
vi.mock("@/lib/auth/client", () => ({
  useAuth: () => ({ getToken: async () => "test", isSignedIn: true }),
  useUser: () => ({ user: { firstName: "Alex" } }),
}));
const http = vi.fn<typeof fetch>();
const workspace = {
  id: crypto.randomUUID(),
  name: "Home",
  description: null,
  shortLink: null,
};
const destination = {
  ...workspace,
  id: crypto.randomUUID(),
  name: "Side projects",
};
const createLabel = /^Plan with AI/;
function response(event: object) {
  return new Response(`${JSON.stringify(event)}\n`, {
    headers: { "Content-Type": "application/x-ndjson" },
  });
}
beforeEach(() => {
  vi.stubGlobal("fetch", http);
  vi.stubEnv("NEXT_PUBLIC_API_URL", "http://localhost:3011");
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.resetAllMocks();
});

async function openDialog(client = new QueryClient()) {
  http.mockResolvedValueOnce(
    Response.json({ enabled: true, direct: true, search: false })
  );
  render(
    <QueryClientProvider client={client}>
      <WorkspaceShellProvider
        currentUserInitials="A"
        workspaces={[workspace, destination]}
      >
        <HeaderCreateStackedPopover workspaceId={workspace.id} />
      </WorkspaceShellProvider>
    </QueryClientProvider>
  );
  fireEvent.click(screen.getByRole("button", { name: "Create" }));
  fireEvent.change(await screen.findByLabelText("Destination workspace"), {
    target: { value: destination.id },
  });
  const option = await screen.findByRole("button", { name: createLabel });
  await waitFor(() => expect(option).toBeEnabled());
  fireEvent.click(option);
  return screen.findByLabelText("Project brief");
}

it("saves one prompt to the selected workspace and opens the board after a retry", async () => {
  const field = await openDialog();
  const create = screen.getByRole("button", { name: "Create board" });
  expect(create).toBeDisabled();
  fireEvent.change(field, { target: { value: "  Make a reading tracker  " } });
  http.mockResolvedValueOnce(
    response({ type: "error", message: "Please retry." })
  );
  fireEvent.click(create);
  expect(await screen.findByRole("alert")).toHaveTextContent("Please retry.");
  expect(field).toHaveValue("  Make a reading tracker  ");
  expect(router.push).not.toHaveBeenCalled();
  http.mockResolvedValueOnce(
    response({ type: "created", boardKey: "myBoard1" })
  );
  fireEvent.click(create);
  await waitFor(() => expect(router.push).toHaveBeenCalledWith("/b/myBoard1"));
  expect(http).toHaveBeenCalledTimes(3);
  const body = http.mock.calls[1][1]?.body;
  expect(JSON.parse(String(body))).toEqual({
    action: "create",
    prompt: "Make a reading tracker",
    workspaceId: destination.id,
    requestId: expect.any(String),
  });
  expect(http.mock.calls[2][1]?.body).toEqual(body);
});

it("cancels without creating anything", async () => {
  const field = await openDialog();
  fireEvent.change(field, { target: { value: "A new project" } });
  fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
  expect(http).toHaveBeenCalledTimes(1);
  expect(router.push).not.toHaveBeenCalled();
  expect(screen.queryByLabelText("Project brief")).toBeNull();
});

const category = {
  question: "What are you shopping for?",
  choices: ["Groceries", "Hardware", "Clothes", "School supplies"],
};
const goal = {
  question: "What is your fitness goal?",
  choices: ["Strength", "Endurance"],
};
const equipment = {
  question: "Which equipment do you have?",
  choices: ["None", "Gym equipment"],
};

async function ask(prompt: string, questions: (typeof category)[]) {
  const field = await openDialog();
  fireEvent.change(field, { target: { value: prompt } });
  http.mockResolvedValueOnce(response({ type: "questions", questions }));
  fireEvent.click(screen.getByRole("button", { name: "Create board" }));
  await screen.findByText(questions[0].question);
}

it("asks one shopping question and submits the chosen category with the original brief", async () => {
  const prompt = "Give me a shopping list";
  await ask(prompt, [category]);
  expect(router.push).not.toHaveBeenCalled();
  const create = screen.getByRole("button", { name: "Create board" });
  expect(create).toBeDisabled();
  fireEvent.click(screen.getByRole("button", { name: "Hardware" }));
  http.mockResolvedValueOnce(
    response({ type: "created", boardKey: "shopping" })
  );
  fireEvent.click(create);
  await waitFor(() => expect(router.push).toHaveBeenCalledWith("/b/shopping"));
  const initial = JSON.parse(String(http.mock.calls[1][1]?.body));
  expect(JSON.parse(String(http.mock.calls[2][1]?.body))).toEqual({
    ...initial,
    prompt,
    answers: [{ question: category.question, answer: "Hardware" }],
  });
});

it("collects both workout answers together and preserves custom and delegated replies after failure", async () => {
  await ask("I need a workout", [goal, equipment]);
  const create = screen.getByRole("button", { name: "Create board" });
  fireEvent.click(screen.getAllByRole("button", { name: "Decide for me" })[0]);
  expect(create).toBeDisabled();
  const custom = screen.getByLabelText(`Your answer to ${equipment.question}`);
  fireEvent.change(custom, { target: { value: "  " } });
  expect(create).toBeDisabled();
  fireEvent.change(custom, { target: { value: "Resistance bands" } });
  http.mockResolvedValueOnce(response({ type: "error", message: "Retry" }));
  fireEvent.click(create);
  await screen.findByRole("alert");
  expect(custom).toHaveValue("Resistance bands");
  expect(JSON.parse(String(http.mock.calls[2][1]?.body)).answers).toEqual([
    { question: goal.question, answer: "Decide for me" },
    { question: equipment.question, answer: "Resistance bands" },
  ]);
  http.mockResolvedValueOnce(
    response({ type: "created", boardKey: "workout" })
  );
  fireEvent.click(create);
  await waitFor(() => expect(router.push).toHaveBeenCalledWith("/b/workout"));
  expect(http.mock.calls[3][1]?.body).toEqual(http.mock.calls[2][1]?.body);
});

it("drops old answers when the brief changes and supports canceling questions", async () => {
  await ask("Shopping list", [category]);
  fireEvent.click(screen.getByRole("button", { name: "Hardware" }));
  fireEvent.click(screen.getByRole("button", { name: "Edit brief" }));
  const field = screen.getByLabelText("Project brief");
  expect(field).toHaveFocus();
  expect(field).toHaveValue("Shopping list");
  fireEvent.change(field, { target: { value: "I need a workout" } });
  http.mockResolvedValueOnce(
    response({ type: "questions", questions: [goal, equipment] })
  );
  fireEvent.click(screen.getByRole("button", { name: "Create board" }));
  await screen.findByText(goal.question);
  const next = JSON.parse(String(http.mock.calls[2][1]?.body));
  expect(next.requestId).not.toBe(
    JSON.parse(String(http.mock.calls[1][1]?.body)).requestId
  );
  expect(next.answers).toBeUndefined();
  fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
  expect(http).toHaveBeenCalledTimes(3);
  expect(router.push).not.toHaveBeenCalled();
});

it("streams split events into the waiting overlay and cancels without navigation", async () => {
  const field = await openDialog();
  fireEvent.click(screen.getByRole("button", { name: "Plan a trip" }));
  expect(field).toHaveValue("A weekend trip to Paris for a family of four");
  const stream = new TransformStream<Uint8Array, Uint8Array>();
  const writer = stream.writable.getWriter();
  http.mockResolvedValueOnce(
    new Response(stream.readable, {
      headers: { "Content-Type": "application/x-ndjson" },
    })
  );
  fireEvent.keyDown(field, { key: "Enter", shiftKey: true });
  expect(http).toHaveBeenCalledTimes(1);
  fireEvent.keyDown(field, { key: "Enter" });
  const write = (value: string) =>
    act(async () => {
      await writer.write(new TextEncoder().encode(value));
    });
  await write('{"type":"progress","activity":"under');
  await write('standing"}\n');
  expect(await screen.findByText("Understanding your project…")).toBeVisible();
  expect(field).not.toBeVisible();
  await write('{"type":"progress","activity":"organizing"}\n');
  expect(await screen.findByText("Organizing lists and tasks…")).toBeVisible();
  await write('{"type":"progress","activity":"covers"}\n');
  expect(
    await screen.findByText("Finding photos for selected cards…")
  ).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
  expect(http.mock.calls[1][1]?.signal?.aborted).toBe(true);
  await write('{"type":"created","boardKey":"late"}\n');
  await writer.close();
  expect(router.push).not.toHaveBeenCalled();
});

it("hands the short link to board chat, previews and discards edits, applies once and finishes", async () => {
  const client = new QueryClient();
  const invalidate = vi.spyOn(client, "invalidateQueries");
  const field = await openDialog(client);
  const session = {
    revision: "a".repeat(64),
    expiresAt: new Date(Date.now() + 60_000).toISOString(),
  };
  http.mockResolvedValueOnce(
    response({ type: "created", boardKey: "trip", session })
  );
  fireEvent.change(field, { target: { value: "Family weekend in Paris" } });
  fireEvent.keyDown(field, { key: "Enter" });
  await waitFor(() => expect(router.push).toHaveBeenCalledWith("/b/trip"));
  render(
    <QueryClientProvider client={client}>
      <RefinementPanel boardKey="trip" />
    </QueryClientProvider>
  );
  const edit = await screen.findByLabelText("Change request");
  const proposal = {
    changes: [{ kind: "renameBoard", name: "Paris with kids" }],
  };
  const preview = {
    type: "proposal",
    summary: ["Rename the board to Paris with kids"],
    proposal,
  };
  const submit = () =>
    fireEvent.click(screen.getByRole("button", { name: "Preview changes" }));
  fireEvent.change(edit, { target: { value: "Rename it Paris with kids" } });
  http.mockResolvedValueOnce(response(preview));
  submit();
  fireEvent.click(await screen.findByText("Discard"));
  expect(http).toHaveBeenCalledTimes(3);
  http.mockResolvedValueOnce(response(preview));
  submit();
  const boardId = crypto.randomUUID();
  const next = {
    ...session,
    type: "ready",
    boardKey: boardId,
    revision: "b".repeat(64),
  };
  http.mockResolvedValueOnce(response(next));
  fireEvent.click(await screen.findByText("Apply changes"));
  await screen.findByText("Applied");
  expect(invalidate).toHaveBeenCalledWith({
    queryKey: ["board", "detail", "trip"],
  });
  expect(invalidate).toHaveBeenCalledWith({
    queryKey: ["board", "detail", boardId],
  });
  const request = (i: number) =>
    JSON.parse(String(http.mock.calls[i][1]?.body));
  expect(request(4)).toMatchObject({
    personal: true,
    action: "apply",
    requestId: request(1).requestId,
    revision: session.revision,
    proposal,
  });
  fireEvent.change(screen.getByLabelText("Change request"), {
    target: { value: "Add a museum" },
  });
  http.mockResolvedValueOnce(
    response({ type: "error", message: "Try again." })
  );
  submit();
  await screen.findByRole("alert");
  expect(request(5).revision).toBe(next.revision);
  expect(screen.getByLabelText("Change request")).toHaveValue("Add a museum");
  http.mockResolvedValueOnce(response({ type: "finished" }));
  fireEvent.click(screen.getByRole("button", { name: "Finish board chat" }));
  await waitFor(() => expect(http).toHaveBeenCalledTimes(7));
  expect(request(6)).toMatchObject({ personal: true, action: "finish" });
  expect(screen.queryByLabelText("Change request")).toBeNull();
});
