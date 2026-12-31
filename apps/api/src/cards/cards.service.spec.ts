import { BadRequestException, NotFoundException } from "@nestjs/common";
import { expect, it, vi } from "vitest";
import type { PrismaService } from "../prisma/prisma.service";
import type { CloudinaryService } from "../uploads/cloudinary.service";
import { CardsService } from "./cards.service";

function setup(secondBoard = "board") {
  const a = { id: "a", boardId: "board", cards: [{ id: "1" }, { id: "2" }] };
  const b = { id: "b", boardId: secondBoard, cards: [{ id: "3" }] };
  const update = vi.fn();
  const tx = {
    list: { findMany: vi.fn().mockResolvedValue([a, b]) },
    card: { update },
  };
  const prisma = {
    hasRoadmaps: async () => true,
    $transaction: (fn: (db: typeof tx) => Promise<void>) => fn(tx),
    card: { findMany: vi.fn() },
  };
  const service = new CardsService(
    prisma as unknown as PrismaService,
    {} as CloudinaryService
  );
  return { service, update };
}
it.each([
  { target: ["3"], source: ["1"] },
  { target: ["3", "3"], source: ["1"] },
  { target: ["3", "4"], source: ["1"] },
  { target: ["1", "2"], source: ["3"] },
])("rejects missing, duplicate, foreign or swapped cards before writing $target", async ({
  target,
  source,
}) => {
  const { service, update } = setup();
  await expect(
    service.setListCardOrderForUser("b", "owner", target, {
      listId: "a",
      cardIds: source,
    })
  ).rejects.toThrow(BadRequestException);
  expect(update).not.toHaveBeenCalled();
});
it("requires the source and target to share a board", async () => {
  const { service, update } = setup("another");
  await expect(
    service.setListCardOrderForUser("b", "owner", ["2", "3"], {
      listId: "a",
      cardIds: ["1"],
    })
  ).rejects.toThrow(NotFoundException);
  expect(update).not.toHaveBeenCalled();
});
it("rebalances both lists for a single transfer", async () => {
  const { service, update } = setup();
  await service.setListCardOrderForUser("b", "owner", ["2", "3"], {
    listId: "a",
    cardIds: ["1"],
  });
  expect(update.mock.calls).toEqual([
    [{ where: { id: "2" }, data: { listId: "b", pos: 1000 } }],
    [{ where: { id: "3" }, data: { listId: "b", pos: 2000 } }],
    [{ where: { id: "1" }, data: { listId: "a", pos: 1000 } }],
  ]);
});
