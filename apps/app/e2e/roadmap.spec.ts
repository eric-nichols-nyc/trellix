import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, type Page, test } from "@playwright/test";

const { TRIAL_OWNER, TRIAL_OTHER, APP_ORIGIN, API_URL } = process.env;
const hydration = /hydrat/i;
const boardPath = /\/b\/[^/]+$/;
const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });

async function ready(page: Page) {
  await expect(page.getByTestId("user-menu-trigger")).toBeEnabled();
}

async function reloadBoard(page: Page) {
  await page.reload();
  await ready(page);
}

async function completeCard(page: Page, title: string) {
  const check = page.getByRole("checkbox", {
    name: `Mark card complete: ${title}`,
  });
  await expect(check).not.toBeChecked();
  const save = page.waitForResponse((r) => r.request().method() === "PATCH");
  await check.press("Space");
  expect((await save).ok()).toBeTruthy();
  await reloadBoard(page);
  await expect(check).toBeChecked();
}

test.skip(!TRIAL_OWNER, "Run bash apps/app/e2e/roadmap-trial.sh");
test.use({
  actionTimeout: 15_000,
  contextOptions: { reducedMotion: "reduce" },
});
test.beforeEach(async ({ page, baseURL }) => {
  if (
    !(TRIAL_OWNER && TRIAL_OTHER && baseURL) ||
    baseURL !== APP_ORIGIN ||
    !API_URL?.startsWith("http://127.0.0.1:")
  ) {
    throw new Error("Expected isolated local services");
  }
  await page.context().addCookies([
    {
      name: "__Secure-neon-auth.session_token",
      value: TRIAL_OWNER,
      domain: "localhost",
      path: "/",
      secure: true,
      httpOnly: true,
    },
  ]);
  await page.route("**/*", (route) => {
    const origin = new URL(route.request().url()).origin;
    return origin === baseURL || origin === API_URL
      ? route.continue()
      : route.abort();
  });
  page.on("console", (msg) => {
    if (msg.type() === "error") {
      expect.soft(msg.text()).not.toMatch(hydration);
    }
  });
});

test("ordinary boards save edits and a cross-list drag", async ({ page }) => {
  await page.goto("/w");
  await ready(page);
  await button(page, "Create").click();
  await page.getByRole("button", { name: "Start with a blank board" }).click();
  await page.getByLabel("Board title").fill("Manual trial");
  await button(page, "Blue").click();
  await page
    .locator('button[type="submit"]')
    .filter({ hasText: "Create" })
    .click();
  await expect(page).toHaveURL(boardPath);
  for (const name of ["Queue", "Finished"]) {
    await button(page, "Add another list").click();
    const input = page.getByLabel("List name");
    await input.fill(name);
    await input.press("Enter");
    await expect(button(page, name)).toBeVisible();
  }
  await button(page, "Add a card").first().click();
  const title = page.getByLabel("Card title");
  await title.fill("Check drag");
  await title.press("Enter");
  await expect(title).toHaveValue("");
  await expect(title).toBeFocused();
  await reloadBoard(page);
  await completeCard(page, "Check drag");
  const destination = page
    .locator("li")
    .filter({ has: button(page, "Finished") });
  const move = page.waitForResponse(
    (r) =>
      r.request().method() === "PATCH" && !!r.request().postDataJSON().listId
  );
  const card = page.getByText("Check drag", { exact: true });
  const end = await destination.boundingBox();
  if (!end) {
    throw new Error("Missing drop target");
  }
  // Cross dnd-kit's activation threshold before reaching the empty column.
  await card.hover({ position: { x: 40, y: 7 } });
  await page.mouse.down();
  await page.mouse.move(end.x + 66, end.y + 46, { steps: 24 });
  await page.evaluate(
    () =>
      new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve))
      )
  );
  await page.mouse.up();
  expect((await move).ok()).toBeTruthy();
  await reloadBoard(page);
  await expect(destination.getByRole("checkbox")).toBeChecked();
  await button(page, "Create").click();
  await page.getByRole("button", { name: "Start with a template" }).click();
  await page.getByRole("button", { name: "Kanban Template" }).click();
  await expect(button(page, "Backlog")).toBeVisible();
  await reloadBoard(page);
  await expect(page.getByText("[Example task with designs]")).toBeVisible();
});

const prd = readFileSync(join(__dirname, "../../../PRD.md"), "utf8");
const start = prd.indexOf("# Project Roadmap", prd.indexOf("### 10.3 "));
const sample = prd.slice(start, prd.indexOf("\n```", start));
const foundation = "1.1 — Project Foundation";
const authentication = "1.2 — Authentication";

for (const source of ["paste", "file"]) {
  test(`editable ${source} import persists independently`, async ({ page }) => {
    await page.goto("/roadmap-file");
    await expect(button(page, "Choose roadmap")).toBeVisible();
    if (source === "paste") {
      await page.getByLabel("Paste Markdown").fill(sample);
      await button(page, "Preview board").click();
    } else {
      await page.getByLabel("Markdown file").setInputFiles({
        name: "Roadmap.md",
        mimeType: "text/markdown",
        buffer: Buffer.from(sample),
      });
    }
    await button(page, "Import board").click();
    await expect(
      page.getByRole("dialog", { name: "Import an editable copy" })
    ).toBeVisible();
    await expect(button(page, "Connect board")).toHaveCount(0);
    await button(page, "Create editable board").click();
    await expect(page).toHaveURL(boardPath);
    await ready(page);
    await expect(button(page, "Sync Roadmap")).toHaveCount(0);
    await completeCard(page, foundation);
  });
}

// Only the second tab acts as an editor. The application receives a real,
// serializable file handle and loses read permission on demand.
async function localFile(page: Page) {
  const editor = await page.context().newPage();
  await editor.goto("/roadmap-file");
  const handle = await editor.evaluateHandle(async () => {
    const root = await navigator.storage.getDirectory();
    return root.getFileHandle("Roadmap.md", { create: true });
  });
  await page.addInitScript(() => {
    Object.defineProperty(window, "showOpenFilePicker", {
      value: async () => {
        const root = await navigator.storage.getDirectory();
        return [await root.getFileHandle("Roadmap.md")];
      },
    });
    Object.defineProperty(FileSystemHandle.prototype, "queryPermission", {
      value: ({ mode }: { mode: string }) =>
        Promise.resolve(
          mode === "read" && !sessionStorage.denied ? "granted" : "denied"
        ),
    });
    Object.defineProperty(FileSystemFileHandle.prototype, "createWritable", {
      value: () => {
        sessionStorage.writeAttempt = "true";
        throw new Error("Read-only source");
      },
    });
  });
  return {
    write: (value: string) =>
      handle.evaluate(async (file, text) => {
        const stream = await file.createWritable();
        await stream.write(text);
        await stream.close();
      }, value),
    async unchanged(value: string) {
      const bytes = await handle.evaluate(async (file) =>
        Array.from(new Uint8Array(await (await file.getFile()).arrayBuffer()))
      );
      expect(Buffer.from(bytes)).toEqual(Buffer.from(value));
      expect(
        await page.evaluate(() => sessionStorage.writeAttempt)
      ).toBeUndefined();
    },
  };
}

test("connected board syncs explicitly and recovers without losing owner data", async ({
  page,
  request,
}) => {
  test.setTimeout(90_000);
  const source = await localFile(page);
  await source.write(sample);
  await page.goto("/w");
  await ready(page);
  await button(page, "Create").click();
  await page.getByRole("button", { name: "Use Markdown roadmap" }).click();
  await button(page, "Choose roadmap").click();
  await button(page, "Save board").press("Enter");
  const dialog = page.getByRole("dialog");
  await expect(dialog).toHaveAccessibleName("Save roadmap");
  await expect(dialog.locator(":focus")).toHaveCount(1);
  await button(page, "Connect board").click();
  await expect(page).toHaveURL(boardPath);
  await ready(page);
  const board = page.url();
  const boardId = new URL(board).pathname.split("/").at(-1);
  const progress = page.getByRole("progressbar", { name: "Overall progress" });
  const focus = page
    .getByRole("region", { name: "Overall roadmap progress" })
    .getByRole("button");
  const current = page.locator('button[aria-current="true"]');
  const sync = button(page, "Sync Roadmap");
  await expect(progress).toHaveAttribute(
    "aria-valuetext",
    "2 of 7 complete (29%)"
  );
  await expect(focus).toHaveAccessibleName(`Current focus ${foundation}`);
  await expect(button(page, "Add another list")).toHaveCount(0);
  for (const width of [320, 390, 768, 1366]) {
    await page.setViewportSize({ width, height: width === 320 ? 568 : 800 });
    await expect(sync).toBeInViewport({ ratio: 1 });
    const search = await page.getByRole("searchbox").boundingBox();
    const create = await button(page, "Create").boundingBox();
    if (!(search && create)) {
      throw new Error("Missing header controls");
    }
    expect(search.x + search.width).toBeLessThanOrEqual(create.x);
    await focus.press("Enter");
    await expect(current).toBeFocused();
    await expect(current).toBeInViewport({ ratio: 1 });
  }
  await page.keyboard.press("Enter");
  await expect(dialog).toHaveAccessibleName(foundation);
  await expect(dialog.locator(":focus")).toHaveCount(1);
  await expect(dialog.getByText("Read-only")).toBeVisible();
  const cardUrl = page.url();
  await page.keyboard.press("Escape");
  await expect(page).toHaveURL(board);
  await expect(current).toBeFocused();
  await source.unchanged(sample);

  const headersFor = async (identity: string | undefined) => {
    const response = await request.get("/api/auth/token", {
      headers: { cookie: `__Secure-neon-auth.session_token=${identity}` },
    });
    const { token } = await response.json();
    return { Authorization: `Bearer ${token}`, Origin: APP_ORIGIN ?? "" };
  };
  const headers = await headersFor(TRIAL_OWNER);
  const other = await headersFor(TRIAL_OTHER);
  expect(
    (
      await request.get(`${API_URL}/api/workspaces/mine`, { headers: other })
    ).ok()
  ).toBeTruthy();
  const boardApi = `${API_URL}/api/boards/${boardId}`;
  const cardApi = `${API_URL}/api/cards/${new URL(cardUrl).pathname.split("/").at(-1)}`;
  const detail = async () => (await request.get(boardApi, { headers })).json();
  const card = await (await request.get(cardApi, { headers })).json();
  const byId = `${API_URL}/api/cards/${card.id}`;
  expect((await request.get(boardApi)).status()).toBe(401);
  for (const url of [boardApi, cardApi]) {
    expect((await request.get(url, { headers: other })).status()).toBe(404);
  }
  expect(
    (await request.patch(byId, { headers, data: { completed: true } })).status()
  ).toBe(404);
  const note = { text: "Keep this note" };
  expect(
    (
      await request.post(`${byId}/comments`, { headers: other, data: note })
    ).status()
  ).toBe(404);
  expect(
    (await request.post(`${byId}/comments`, { headers, data: note })).ok()
  ).toBeTruthy();
  expect(
    (
      await request.post(`${byId}/attachments/link`, {
        headers,
        data: { name: "Trial link", url: "https://example.invalid/notes" },
      })
    ).ok()
  ).toBeTruthy();
  const before = await detail();
  await source.unchanged(sample);
  const revised = `${sample
    .replace("1.1 Project Foundation", "1.2 Authentication")
    .replace(
      "[ ] Configure automated testing.",
      "[x] Configure automated testing."
    )}\n- [ ] Verify logout.`;
  await source.write(revised);
  await reloadBoard(page);
  await expect(progress).toHaveAttribute("value", "2");
  expect(await detail()).toEqual(before);
  for (const trigger of [
    page.locator('button[aria-label^="Open profile"]'),
    page.getByTitle("Roadmap.md", { exact: true }),
  ]) {
    await trigger.press("Enter");
    await expect(dialog).toBeVisible();
    await expect(dialog).toHaveCSS("animation-name", "none");
    await expect(trigger).toHaveAttribute(
      "aria-controls",
      await dialog.evaluate((el) => el.id)
    );
    await page.keyboard.press("Escape");
    await expect(trigger).toBeFocused();
  }
  const syncResponse = () =>
    page.waitForResponse(
      (r) => r.url().endsWith("/sync") && r.request().method() === "POST"
    );
  const posted = syncResponse();
  await sync.click();
  const response = await posted;
  expect(response.status()).toBe(200);
  await expect(page.getByText("Focus updated")).toBeVisible();
  expect(
    (
      await request.post(response.url(), {
        headers: other,
        data: response.request().postDataJSON(),
      })
    ).status()
  ).toBe(404);
  await expect(progress).toHaveAttribute(
    "aria-valuetext",
    "3 of 8 complete (38%)"
  );
  await expect(focus).toHaveAccessibleName(`Current focus ${authentication}`);
  await expect(page.locator('[aria-live="polite"] time')).toContainText(
    "Synced"
  );
  await source.unchanged(revised);
  await reloadBoard(page);
  await expect(progress).toHaveAttribute(
    "aria-valuetext",
    "3 of 8 complete (38%)"
  );
  await expect(current).toContainText(authentication);
  await current.press("Enter");
  await expect(
    dialog.getByRole("checkbox", { name: "Verify logout." })
  ).toBeDisabled();
  await page.keyboard.press("Escape");
  await expect(current).toBeFocused();
  const saved = await detail();
  await sync.click();
  await expect(page.getByText("Roadmap synced · No changes")).toBeVisible();
  const repeated = await detail();
  expect(repeated.lists).toEqual(saved.lists);
  await source.unchanged(revised);
  await source.write("# Invalid roadmap");
  await sync.click();
  await expect(dialog).toHaveAccessibleName("Sync stopped");
  await page.keyboard.press("Escape");
  await expect(sync).toBeFocused();
  expect(await detail()).toEqual(repeated);
  await source.unchanged("# Invalid roadmap");
  const removed = revised.replace("- [ ] Verify protected routes.", "");
  await source.write(removed);
  const rejected = syncResponse();
  await sync.click();
  await expect(dialog).toHaveAccessibleName("Sync stopped");
  expect((await rejected).status()).toBe(409);
  await expect(dialog).toContainText("Verify protected routes");
  await page.keyboard.press("Escape");
  await expect(sync).toBeFocused();
  expect(await detail()).toEqual(repeated);
  await source.unchanged(removed);
  await reloadBoard(page);
  await expect(current).toContainText(authentication);
  const recovered = revised.replace("[ ] Verify logout.", "[x] Verify logout.");
  await source.write(recovered);
  await page.evaluate(() => {
    sessionStorage.denied = "true";
  });
  await sync.click();
  await expect(dialog.getByRole("status")).toContainText("couldn’t read");
  await page.evaluate(() => sessionStorage.removeItem("denied"));
  await button(page, "Restore file access").click();
  await button(page, "Confirm original file").click();
  await expect(dialog.getByRole("status")).toContainText(
    "File access restored"
  );
  await page.keyboard.press("Escape");
  await expect(sync).toBeFocused();
  expect(await detail()).toEqual(repeated);
  await sync.click();
  await expect(progress).toHaveAttribute(
    "aria-valuetext",
    "4 of 8 complete (50%)"
  );
  await source.unchanged(recovered);
  await page.goto(cardUrl);
  await expect(page.getByRole("heading", { name: foundation })).toBeVisible();
  await expect(page.getByText("Trial link", { exact: true })).toBeVisible();
  await button(page, "Comments").click();
  await expect(page.getByText(note.text)).toBeVisible();
  await expect(
    page.getByRole("checkbox", { name: "Configure automated testing." })
  ).toBeChecked();
});
