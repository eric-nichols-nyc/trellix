import { expect, test } from "@playwright/test";

const signInPath = /\/sign-in(?:\?|$)/;

test.describe("Home", () => {
  test("shows main heading", async ({ page }) => {
    await page.goto("/");
    await expect(
      page.getByRole("heading", {
        name: "Organize work. Ship faster.",
        level: 1,
      })
    ).toBeVisible();
  });
});

test("protects workspaces and exposes sign-up and recovery", async ({
  page,
}) => {
  await page.goto("/w");
  await expect(page).toHaveURL(signInPath);
  await page.getByRole("button", { name: "Forgot password?" }).click();
  await expect(
    page.getByRole("button", { name: "Send reset code" })
  ).toBeVisible();
  await page.getByRole("button", { name: "Back to sign in" }).click();
  await page.getByRole("link", { name: "Create account" }).click();
  // Wait for the App Router transition before checking the rendered form.
  await page.waitForURL("**/sign-up");
  await expect(page.getByLabel("Full name")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Continue with Google" })
  ).toBeVisible();
});
