import { expect, test } from "@playwright/test";

const image =
  "https://images.unsplash.com/photo-boat?ixid=test&w=400#unsplash=river_artist&name=River+Artist";
const options = /^More options for card: River cruise$/;
const coverLabel = /^Change cover$/i;

test("Paris weekend shows selective covers, credit and a removable photo", async ({
  page,
  baseURL,
}) => {
  const cruise = {
    id: "boat",
    name: "River cruise",
    shortLink: "cruise",
    coverImage: image as string | null,
    pos: 1000,
  };
  const board = {
    id: "paris",
    name: "Paris weekend",
    lists: [
      {
        id: "day",
        name: "Saturday",
        pos: 1000,
        cards: [cruise, { id: "bag", name: "Pack for four", pos: 2000 }],
      },
    ],
  };
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  let creates = 0;
  await page.route("**/*", (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin === "https://images.unsplash.com") {
      return route.fulfill({
        path: "public/images/photo-1576502200916-3808e07386a5.jpg",
        contentType: "image/jpeg",
      });
    }
    if (url.origin !== baseURL) {
      return route.abort();
    }
    switch (url.pathname) {
      case "/api/auth/get-session":
        return route.fulfill({
          json: {
            user: { id: "test", name: "Alex", email: "test@example.invalid" },
            session: { id: "test" },
          },
        });
      case "/api/auth/token":
        return route.fulfill({ json: { token: "test" } });
      case "/backend/api/planning/runs":
        expect(request.postDataJSON()).toMatchObject({
          action: "create",
          prompt: "A weekend trip to Paris for a family of four",
        });
        creates += 1;
        return route.fulfill({
          contentType: "application/x-ndjson",
          body: '{"type":"progress","activity":"covers"}\n{"type":"created","boardKey":"paris"}\n',
        });
      case "/backend/api/boards/paris":
        return route.fulfill({ json: board });
      case "/backend/api/cards/boat":
        expect(request.method()).toBe("PATCH");
        expect(request.postDataJSON()).toEqual({
          coverImage: null,
          coverColor: null,
        });
        cruise.coverImage = null;
        return route.fulfill({ json: cruise });
      default:
        return route.continue();
    }
  });
  const button = (name: string | RegExp) =>
    page.getByRole("button", { name, exact: true });
  const cards = page.getByTestId("list-card");
  const cover = cards.filter({ hasText: "River cruise" }).locator("img");
  const author = page.getByRole("link", { name: "River Artist" });
  await page.goto("/");
  await button("Plan a trip").click();
  await button("Create board").click();
  await expect(page).toHaveURL("/b/paris");
  await expect(cover).toBeVisible();
  await expect
    .poll(() =>
      cover.evaluate(
        (node) => node instanceof HTMLImageElement && node.naturalWidth > 0
      )
    )
    .toBe(true);
  await expect(cards).toHaveCount(2);
  await expect(
    cards.filter({ hasText: "Pack for four" }).locator("img")
  ).toHaveCount(0);
  await expect(author).toHaveAttribute(
    "href",
    "https://unsplash.com/@river_artist?utm_source=trellix&utm_medium=referral"
  );
  await page.reload();
  await expect(cover).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await cover.click();
  await expect(page).toHaveURL("/c/cruise");
  await expect(button("Close card")).toBeVisible();
  await expect(author).toBeVisible();
  await button("Close card").click();
  await button(options).click();
  await button(coverLabel).click();
  await button("Remove cover").click();
  await expect(cover).toHaveCount(0);
  await expect.poll(() => cruise.coverImage).toBeNull();
  await page.reload();
  await expect(cards).toHaveCount(2);
  await expect(cover).toHaveCount(0);
  expect(creates).toBe(1);
  expect(errors).toEqual([]);
});
