import type { QueryClient } from "@tanstack/react-query";
import type { BoardCard, BoardDetail } from "@/types/board-detail";

/** Stable cache key for board detail; used by `useBoardDetail` and future invalidations. */
export const boardDetailQueryKey = (boardKey: string) =>
  ["board", "detail", boardKey] as const;

// Card routes know the canonical short link, while a board may be open by UUID.
export async function syncBoardCard(
  client: QueryClient,
  cardId: string,
  patch?: Partial<
    Pick<BoardCard, "name" | "completed" | "checklists" | "closed">
  >
) {
  const matches = client.getQueriesData<BoardDetail>({
    queryKey: ["board", "detail"],
  });
  for (const [queryKey, cached] of matches) {
    if (
      !cached?.lists.some((list) =>
        list.cards.some((card) => card.id === cardId)
      )
    ) {
      continue;
    }
    const exact = { queryKey, exact: true };
    await client.cancelQueries(exact);
    if (patch) {
      client.setQueryData<BoardDetail>(
        queryKey,
        (board) =>
          board && {
            ...board,
            lists: board.lists.map((list) => ({
              ...list,
              cards: patch.closed
                ? list.cards.filter((card) => card.id !== cardId)
                : list.cards.map((card) =>
                    card.id === cardId ? { ...card, ...patch } : card
                  ),
            })),
          }
      );
    }
    client.invalidateQueries(exact);
  }
}
