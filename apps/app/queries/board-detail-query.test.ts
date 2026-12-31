import { QueryClient } from "@tanstack/react-query";
import { describe, expect, it } from "vitest";
import { cardMovePersistPayload } from "@/lib/board/card-list-pos";
import {
  type BoardDetail,
  normalizeBoardDetailPayload,
} from "@/types/board-detail";
import { boardDetailQueryKey, syncBoardCard } from "./board-detail-query";

function boardFixture() {
  return normalizeBoardDetailPayload({
    id: "uuid",
    shortLink: "short",
    lists: [
      {
        id: "a",
        cards: [
          { id: "one", listId: "a", pos: 1 },
          { id: "two", listId: "a", pos: 2 },
          { id: "hidden", closed: true },
        ],
      },
      {
        id: "b",
        cards: [
          { id: "three", listId: "b", pos: 1000 },
          { id: "four", listId: "b", pos: 1000.000_000_01 },
        ],
      },
      { id: "archived", closed: true, cards: [{ id: "other" }] },
    ],
  });
}
describe("board edits", () => {
  it("updates every route for a saved card before refreshing and removes archived cards", async () => {
    const client = new QueryClient();
    const keys = ["uuid", "short"].map(boardDetailQueryKey);
    for (const key of keys) {
      client.setQueryData(key, boardFixture());
    }
    const unrelated = boardDetailQueryKey("other");
    client.setQueryData(
      unrelated,
      normalizeBoardDetailPayload({ id: "other" })
    );
    const get = (key: ReturnType<typeof boardDetailQueryKey>) =>
      client.getQueryData<BoardDetail>(key)?.lists[0].cards;
    await syncBoardCard(client, "one", { name: "Saved", completed: true });
    for (const key of keys) {
      expect(get(key)?.[0]).toMatchObject({ name: "Saved", completed: true });
    }
    await syncBoardCard(client, "one", { closed: true });
    for (const key of keys) {
      expect(get(key)?.map((card) => card.id)).toEqual(["two"]);
    }
    expect(client.getQueryState(unrelated)?.isInvalidated).toBe(false);
  });
  it("rebalance includes both active lists without mutating the snapshot used for rollback", () => {
    const board = boardFixture();
    const original = structuredClone(board);
    expect(board.lists.map((list) => list.id)).toEqual(["a", "b"]);
    const result = cardMovePersistPayload(board, ["a", "b"], {
      a: ["one"],
      b: ["three", "two", "four"],
    })?.variables;
    expect(result).toMatchObject({
      mode: "reorder",
      source: { listId: "a", cardIds: ["one"] },
      listId: "b",
      cardIds: ["three", "two", "four"],
    });
    expect(
      result?.nextBoardDetail.lists.map((l) => l.cards.map((c) => c.pos))
    ).toEqual([[1000], [1000, 2000, 3000]]);
    expect(board).toEqual(original);
  });
});
