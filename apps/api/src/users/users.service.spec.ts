import { ConflictException, UnauthorizedException } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { describe, expect, it, vi } from "vitest";
import { PrismaService } from "../prisma/prisma.service";
import { UsersService } from "./users.service";

const subject = "5b05851d-65b6-49af-be9e-29a50b65a08a";
const identity = {
  email: "Owner@example.test",
  emailVerified: false,
  name: "Test Owner",
  image: null,
  ownerId: null,
};

async function setup() {
  const tx = {
    $queryRaw: vi.fn().mockResolvedValue([{ id: subject }]),
    $executeRaw: vi.fn().mockResolvedValue(1),
    user: {
      findUnique: vi.fn().mockResolvedValue(null),
      findFirst: vi.fn().mockResolvedValue(null),
      create: vi.fn().mockResolvedValue({ id: "owner" }),
      delete: vi.fn(),
    },
    workspace: { findUnique: vi.fn().mockResolvedValue(null) },
  };
  const db = {
    $queryRaw: vi.fn().mockResolvedValue([identity]),
    $executeRaw: vi.fn(),
    $transaction: vi.fn((run: (client: typeof tx) => Promise<unknown>) =>
      run(tx)
    ),
  };
  const module = await Test.createTestingModule({
    providers: [
      { provide: PrismaService, useValue: db },
      {
        provide: UsersService,
        inject: [PrismaService],
        useFactory: (client: PrismaService) => new UsersService(client),
      },
    ],
  }).compile();
  return { users: module.get(UsersService), db, tx };
}

describe("Trellix account ownership", () => {
  it("refuses inactive identities before touching local data", async () => {
    const { users, db } = await setup();
    db.$queryRaw.mockResolvedValueOnce([]);
    await expect(users.resolveOwner(subject)).rejects.toThrow(
      UnauthorizedException
    );
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it("resolves an active owner without a verified email", async () => {
    const { users, db } = await setup();
    db.$queryRaw.mockResolvedValueOnce([{ ...identity, ownerId: "owner" }]);
    await expect(users.resolveOwner(subject)).resolves.toBe("owner");
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it("creates the user and one workspace in the same transaction", async () => {
    const { users, tx } = await setup();
    await expect(users.resolveOwner(subject)).resolves.toBe("owner");
    expect(tx.user.create).toHaveBeenCalledExactlyOnceWith({
      data: expect.objectContaining({
        email: "owner@example.test",
        authUserId: subject,
        workspaces: {
          create: { name: "My workspace", shortLink: expect.any(String) },
        },
      }),
      select: { id: true },
    });
  });

  it("reuses the owner provisioned while waiting for the lock", async () => {
    const { users, tx } = await setup();
    tx.user.findUnique.mockResolvedValueOnce({ id: "first-owner" });
    await expect(users.resolveOwner(subject)).resolves.toBe("first-owner");
    expect(tx.user.create).not.toHaveBeenCalled();
  });

  it("blocks email-only transfers and unmatched legacy proofs", async () => {
    const { users, tx, db } = await setup();
    tx.user.findFirst.mockResolvedValueOnce({ id: "prior-owner" });
    await expect(users.resolveOwner(subject)).rejects.toThrow(
      ConflictException
    );
    expect(tx.user.create).not.toHaveBeenCalled();
    expect(db.$executeRaw).not.toHaveBeenCalled();
    db.$executeRaw.mockResolvedValueOnce(0);
    await expect(users.linkAccount(subject, "user_other")).rejects.toThrow(
      ConflictException
    );
  });

  it("preserves local data when the identity cannot be deleted", async () => {
    const { users, tx } = await setup();
    tx.user.findUnique.mockResolvedValueOnce({ authUserId: subject });
    tx.$executeRaw.mockResolvedValueOnce(0);
    await expect(users.deleteAccount("owner")).rejects.toThrow(
      ConflictException
    );
    expect(tx.user.delete).not.toHaveBeenCalled();
  });
});
