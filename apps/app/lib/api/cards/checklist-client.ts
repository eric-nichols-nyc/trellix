import { z } from "zod";
import { nestPublicBaseUrl } from "@/lib/api/nest-public-base-url";

export type ChecklistChange =
  | { type: "group"; cardId: string; name: string }
  | { type: "add"; checklistId: string; name: string }
  | { type: "toggle"; id: string; completed: boolean }
  | { type: "delete"; id: string };

const itemSchema = z.object({
  id: z.string(),
  checklistId: z.string(),
  name: z.string(),
  pos: z.number(),
  completed: z.boolean(),
});
const groupSchema = z.object({
  id: z.string(),
  cardId: z.string(),
  name: z.string(),
  pos: z.number(),
  items: z.array(itemSchema),
});

export async function saveChecklist(change: ChecklistChange, token: string) {
  const request = async (
    path: string,
    method: string,
    body?: object
  ): Promise<unknown> => {
    const response = await fetch(`${nestPublicBaseUrl()}/api/${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });
    if (!response.ok) {
      throw new Error("Checklist save failed");
    }
    return response.json();
  };
  switch (change.type) {
    case "group":
      return {
        type: "group",
        group: groupSchema.parse(
          await request(
            `cards/${encodeURIComponent(change.cardId)}/checklists`,
            "POST",
            { name: change.name }
          )
        ),
      } as const;
    case "add":
      return {
        type: "item",
        item: itemSchema.parse(
          await request(
            `checklists/${encodeURIComponent(change.checklistId)}/items`,
            "POST",
            { name: change.name }
          )
        ),
      } as const;
    case "toggle":
      return {
        type: "item",
        item: itemSchema.parse(
          await request(
            `checklist-items/${encodeURIComponent(change.id)}`,
            "PATCH",
            { completed: change.completed }
          )
        ),
      } as const;
    case "delete":
      await request(
        `checklist-items/${encodeURIComponent(change.id)}`,
        "DELETE"
      );
      return { type: "delete", id: change.id } as const;
    default:
      throw new Error("Unknown checklist change");
  }
}
