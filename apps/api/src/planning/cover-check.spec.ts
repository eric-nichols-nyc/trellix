import { afterEach, expect, it, vi } from "vitest";
import { checkParisCovers } from "./cover-check";

const plan = {
  kind: "plan" as const,
  backgroundSearch: "paris skyline",
  board: {
    name: "Family weekend",
    lists: [
      {
        name: "Saturday",
        cards: [
          {
            name: "Seine cruise",
            description: "A river trip",
            checklists: [],
            coverSearch: "seine boat",
          },
          {
            name: "Pack",
            description: "Bring layers",
            checklists: [],
            coverSearch: null,
          },
        ],
      },
    ],
  },
};
function photo(id: string) {
  return Response.json({
    results: [
      {
        id,
        width: 900,
        height: 600,
        user: { name: "Test Artist", username: "artist" },
        urls: { regular: `https://images.unsplash.com/photo-${id}` },
        links: {
          download_location: `https://api.unsplash.com/photos/${id}/download`,
        },
      },
    ],
  });
}
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});
it("reports exactly which cards received photos without recording downloads", async () => {
  const fetchMock = vi
    .fn()
    .mockResolvedValueOnce(photo("sky"))
    .mockResolvedValueOnce(photo("boat"));
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("UNSPLASH_ACCESS_KEY", "test");
  const result = await checkParisCovers(plan);
  expect(result.issues).toEqual([]);
  expect(result.cards).toEqual([
    {
      list: "Saturday",
      card: "Seine cruise",
      search: "seine boat",
      photo: expect.stringContaining("photo-boat#unsplash=artist"),
    },
    { list: "Saturday", card: "Pack", search: null, photo: null },
  ]);
  expect(fetchMock).toHaveBeenCalledTimes(2);
});
it("flags a duplicate image, an unillustrated travel plan and unnecessary clarification", async () => {
  const fetchMock = vi
    .fn()
    .mockResolvedValueOnce(photo("sky"))
    .mockResolvedValueOnce(photo("sky"));
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("UNSPLASH_ACCESS_KEY", "test");
  expect((await checkParisCovers(plan)).issues).toHaveLength(1);
  const plain = structuredClone(plan);
  plain.board.lists[0].cards[0].coverSearch = null;
  fetchMock.mockResolvedValueOnce(photo("sky"));
  expect((await checkParisCovers(plain)).issues).toHaveLength(1);
  expect(
    (await checkParisCovers({ kind: "questions", questions: [] })).issues
  ).toHaveLength(1);
  expect(fetchMock).toHaveBeenCalledTimes(3);
});
