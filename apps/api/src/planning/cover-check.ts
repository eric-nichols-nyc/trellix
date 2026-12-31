import type { z } from "zod";
import type { agentOutputSchema } from "../agents/board-planner/schema";
import { findBoardPhotos } from "../unsplash/background";

// This synthetic travel brief should be visual. Other boards can have no covers.
export async function checkParisCovers(
  result: z.infer<typeof agentOutputSchema>["result"]
) {
  if (result.kind === "questions") {
    return {
      issues: ["The Paris example unexpectedly asked for clarification."],
    };
  }
  const cards = result.board.lists.flatMap((list) => list.cards);
  const requested = cards.filter((card) => card.coverSearch !== null).length;
  const { backgroundImage, covers } = await findBoardPhotos(
    result.backgroundSearch,
    cards,
    AbortSignal.timeout(5000),
    () => null
  );
  const issues: string[] = [];
  if (requested < 1 || requested > 3 || requested === cards.length) {
    issues.push(
      "Expected one to three selected cards and at least one plain card."
    );
  }
  if (!backgroundImage) {
    issues.push("No usable board background.");
  }
  if (requested !== covers.size) {
    issues.push(
      "Some selected covers were invalid, duplicated or unavailable."
    );
  }
  return {
    issues,
    background: backgroundImage ?? null,
    cards: result.board.lists.flatMap((list) =>
      list.cards.map((card) => ({
        list: list.name,
        card: card.name,
        search: card.coverSearch,
        photo: covers.get(card) ?? null,
      }))
    ),
  };
}
