import { fetchNest } from "@/lib/api/fetch-nest";
import { getToken } from "@/lib/auth/server";

import { BoardApiError } from "../boards/board-api-error";

export async function getCard(cardKey: string): Promise<unknown> {
  const token = await getToken();

  if (!token) {
    throw new Error("Not authenticated");
  }

  const response = await fetchNest(
    `/api/cards/${encodeURIComponent(cardKey)}`,
    {
      headers: { Authorization: `Bearer ${token}` },
    }
  );

  if (!response.ok) {
    throw new BoardApiError(
      response.status,
      `${response.status} ${await response.text()}`
    );
  }

  return response.json();
}
