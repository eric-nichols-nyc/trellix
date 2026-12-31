// @vitest-environment node
import { mkdtemp, readFile, rename, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it } from "vitest";

const original = "- [ ] Check the roadmap\n";
const checked = "- [x] Check the roadmap\n";
const external = `${original}Notes added by another editor.\n`;

// Force each interleaving without a timing-dependent sleep. This models a
// staged file replacement on disk, not the implementation of a browser API.
async function simulate(
  save: "before-check" | "before-replace" | "after-replace"
) {
  const directory = await mkdtemp(join(tmpdir(), "trellix-roadmap-"));
  const source = join(directory, "roadmap.md");
  const staged = join(directory, "staged.md");
  try {
    await writeFile(source, original);
    const base = await readFile(source);
    await writeFile(staged, checked);
    if (save === "before-check") {
      await writeFile(source, external);
    }
    if (!(await readFile(source)).equals(base)) {
      return { status: "conflict", text: await readFile(source, "utf8") };
    }
    if (save === "before-replace") {
      await writeFile(source, external);
    }
    await rename(staged, source);
    if (save === "after-replace") {
      await writeFile(source, external);
    }
    const text = await readFile(source, "utf8");
    return { status: text === checked ? "match" : "conflict", text };
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

it("preserves an editor save observed at the last revision check", async () => {
  expect(await simulate("before-check")).toEqual({
    status: "conflict",
    text: external,
  });
});

it("can lose an intervening edit even when the read-back matches", async () => {
  expect(await simulate("before-replace")).toEqual({
    status: "match",
    text: checked,
  });
});

it("detects an editor save after replacement and before read-back", async () => {
  expect(await simulate("after-replace")).toEqual({
    status: "conflict",
    text: external,
  });
});
