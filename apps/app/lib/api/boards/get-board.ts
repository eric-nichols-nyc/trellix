import { fetchNest } from "@/lib/api/fetch-nest";
import { getToken } from "@/lib/auth/server";

import { BoardApiError } from "./board-api-error";

export async function getBoard(boardKey: string): Promise<unknown> {
  const token = await getToken();

  if (!token) {
    throw new Error("Not authenticated");
  }

  const response = await fetchNest(
    `/api/boards/${encodeURIComponent(boardKey)}`,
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
