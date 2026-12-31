import { ForbiddenException } from "@nestjs/common";
import { expect, it, vi } from "vitest";
import type { PrismaService } from "../prisma/prisma.service";
import { BoardsService } from "./boards.service";
import { boardTemplateDefinitionSchema } from "./templates/board-template.schema";

const input = {
  userId: "owner",
  workspaceId: "space",
  name: "Sample",
  requestId: crypto.randomUUID(),
};
it("replays only a matching owner and workspace after a duplicate create", async () => {
  const board = {
    findUnique: vi.fn().mockResolvedValue(null),
    create: vi
      .fn()
      .mockRejectedValue(
        Object.assign(new Error("duplicate"), { code: "P2002" })
      ),
    findFirst: vi
      .fn()
      .mockResolvedValue({ name: "Sample", shortLink: "saved" }),
  };
  const workspace = {
    findUnique: vi.fn().mockResolvedValue({ ownerId: "owner" }),
  };
  const service = new BoardsService({
    board,
    workspace,
  } as unknown as PrismaService);
  await expect(
    service.createForUser({ ...input, userId: "guest" })
  ).rejects.toThrow(ForbiddenException);
  expect(board.create).not.toHaveBeenCalled();
  await expect(service.createForUser(input)).resolves.toHaveProperty(
    "shortLink",
    "saved"
  );
  const id = board.create.mock.calls[0][0].data.id;
  expect(id).toBeTruthy();
  expect(id).not.toEqual(input.requestId);
  expect(board.findFirst).toHaveBeenCalledWith({
    where: { id, userId: "owner", workspaceId: "space" },
  });
  board.findFirst.mockResolvedValue(null);
  await expect(service.createForUser(input)).rejects.toThrow("duplicate");
  expect(board.create.mock.calls[1][0].data.id).toEqual(id);
});
it("rejects oversized checklist text and strips supplied IDs from a template", () => {
  const definition = (name: string) => ({
    id: "sample",
    title: "Sample",
    lists: [
      {
        name: "List",
        cards: [
          {
            name: "Card",
            checklists: [
              { name: "Checklist", items: [{ id: "supplied", name }] },
            ],
          },
        ],
      },
    ],
  });
  expect(
    boardTemplateDefinitionSchema.safeParse(definition("a".repeat(4097)))
      .success
  ).toBe(false);
  expect(
    boardTemplateDefinitionSchema.parse(definition("Read")).lists[0].cards[0]
      .checklists[0].items
  ).toEqual([{ name: "Read", completed: false }]);
});
