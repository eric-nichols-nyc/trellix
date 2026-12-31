import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { findBoardPhotos, recordSelection } from "./background";

const image = "https://images.unsplash.com/photo-123?ixid=abc&w=1080";
const download = "https://api.unsplash.com/photos/aBc-1/download?ixid=abc";
const photo = {
  id: "aBc-1",
  width: 1800,
  height: 1200,
  user: { username: "test_author", name: "Test & Author" },
  urls: { regular: image },
  links: { download_location: download },
};
const http = vi.fn<typeof fetch>();
const controller = new AbortController();

async function findBackground(phrase: string, signal: AbortSignal) {
  const { selections } = await findBoardPhotos(phrase, [], signal, vi.fn());
  return selections[0];
}

beforeEach(() => {
  vi.stubEnv("UNSPLASH_ACCESS_KEY", "test-key");
  vi.stubGlobal("fetch", http);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  http.mockReset();
});

it("chooses the first valid landscape and preserves image, referral and tracking data", async () => {
  http.mockResolvedValueOnce(
    Response.json({ results: [{ ...photo, width: 600 }, photo] })
  );
  const picked = await findBackground("running trail", controller.signal);
  expect(picked?.image).toBe(
    `${image}#unsplash=test_author&name=Test+%26+Author`
  );
  expect(http).toHaveBeenCalledTimes(1);
  const [url, init] = http.mock.calls[0];
  expect(String(url)).toBe(
    "https://api.unsplash.com/search/photos?query=running+trail&orientation=landscape&content_filter=high&per_page=3"
  );
  expect(init).toMatchObject({
    headers: { Authorization: "Client-ID test-key" },
    redirect: "error",
  });
  if (!picked) {
    throw new Error("Expected a landscape");
  }
  http.mockRejectedValueOnce(new Error("offline"));
  await recordSelection(picked);
  expect(String(http.mock.calls[1][0])).toBe(download);
  expect(http.mock.calls[1][1]?.redirect).toBe("error");
});

it("rejects untrusted image hosts, download destinations and malformed profiles", async () => {
  const results = [
    {
      ...photo,
      urls: { regular: "https://images.unsplash.com.example.org/x" },
    },
    {
      ...photo,
      links: { download_location: "https://example.org/photos/aBc-1/download" },
    },
    { ...photo, user: { username: "../settings", name: "Test" } },
  ];
  http.mockResolvedValueOnce(Response.json({ results }));
  expect(
    await findBackground("gym equipment", controller.signal)
  ).toBeUndefined();
  expect(http).toHaveBeenCalledTimes(1);
});

it("allows a default background on empty, malformed, rate-limited or timed-out searches", async () => {
  http
    .mockResolvedValueOnce(Response.json({ results: [] }))
    .mockResolvedValueOnce(new Response("invalid"))
    .mockResolvedValueOnce(new Response(null, { status: 429 }))
    .mockRejectedValueOnce(new DOMException("Timed out", "TimeoutError"));
  for (let attempt = 0; attempt < 4; attempt++) {
    expect(
      await findBackground("forest path", controller.signal)
    ).toBeUndefined();
  }
});

it("propagates user cancellation", async () => {
  const user = new AbortController();
  http.mockImplementationOnce(() => {
    user.abort();
    return Promise.reject(user.signal.reason);
  });
  await expect(findBackground("calm ocean", user.signal)).rejects.toBe(
    user.signal.reason
  );
});

function landscape(id: string) {
  return {
    ...photo,
    id,
    urls: {
      regular: `https://images.unsplash.com/${id}?ixid=abc`,
      small: `https://images.unsplash.com/${id}?ixid=abc&w=400`,
    },
    links: {
      download_location: `https://api.unsplash.com/photos/${id}/download`,
    },
  };
}

it("limits the batch to three distinct cover searches and avoids duplicate photos", async () => {
  const cards = [
    null,
    "https://example.org",
    "Paris skyline",
    "River boats",
    "river BOATS",
    "Park",
    "Museum",
    "Extra",
  ].map((coverSearch) => ({ coverSearch }));
  const report = vi.fn();
  const skyline = landscape("skyline"),
    river = landscape("river"),
    park = landscape("park");
  for (const results of [[skyline], [skyline, river], [river, park], [park]]) {
    http.mockResolvedValueOnce(Response.json({ results }));
  }
  const picked = await findBoardPhotos(
    "Paris skyline",
    cards,
    controller.signal,
    report
  );
  expect(
    http.mock.calls.map(([url]) =>
      new URL(String(url)).searchParams.get("query")
    )
  ).toEqual(["paris skyline", "river boats", "park", "museum"]);
  expect(report).toHaveBeenCalledWith("covers");
  expect(picked.backgroundImage).toContain(`${skyline.urls.regular}#`);
  expect([...picked.covers.keys()]).toEqual([cards[3], cards[5]]);
  expect(picked.covers.get(cards[3])).toContain(`${river.urls.small}#`);
  expect(picked.covers.get(cards[5])).toContain(`${park.urls.small}#`);
  expect(picked.selections.map((item) => item.id)).toEqual([
    "skyline",
    "river",
    "park",
  ]);
});

it("skips unsafe covers and isolates a failed search without a background", async () => {
  const cards = [
    "A@b.com",
    "private 42",
    "hotel room",
    "river sunset",
    "cathedral",
  ].map((coverSearch) => ({ coverSearch }));
  const invalid = landscape("bad");
  invalid.urls.small = "https://example.org/photo";
  http
    .mockResolvedValueOnce(new Response(null, { status: 429 }))
    .mockResolvedValueOnce(Response.json({ results: [landscape("sunset")] }))
    .mockResolvedValueOnce(Response.json({ results: [invalid] }));
  const picked = await findBoardPhotos(null, cards, controller.signal, vi.fn());
  expect(http).toHaveBeenCalledTimes(3);
  expect(picked.backgroundImage).toBeUndefined();
  expect([...picked.covers.keys()]).toEqual([cards[3]]);
});

it("has no photo activity without a key or valid phrases", async () => {
  const report = vi.fn();
  await findBoardPhotos(
    null,
    [{ coverSearch: "not a valid 0123 phrase" }],
    controller.signal,
    report
  );
  vi.stubEnv("UNSPLASH_ACCESS_KEY", "");
  await findBoardPhotos(
    "Paris",
    [{ coverSearch: "Eiffel tower" }],
    controller.signal,
    report
  );
  expect(report).not.toHaveBeenCalled();
  expect(http).not.toHaveBeenCalled();
});
