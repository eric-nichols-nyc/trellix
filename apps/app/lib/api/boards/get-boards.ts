import { fetchNest } from "@/lib/api/fetch-nest";
import { getToken } from "@/lib/auth/server";

export async function getMyBoards(): Promise<unknown> {
  const token = await getToken();

  if (!token) {
    throw new Error("Not authenticated");
  }

  const response = await fetchNest("/api/boards", {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (!response.ok) {
    throw new Error(`Failed: ${response.status} ${await response.text()}`);
  }

  const boards: unknown = await response.json();
  if (!Array.isArray(boards)) {
    throw new Error("Invalid boards response");
  }
  return boards;
}
