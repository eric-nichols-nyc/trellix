import { randomUUID } from "node:crypto";
import {
  ConflictException,
  HttpException,
  ServiceUnavailableException,
} from "@nestjs/common";
import type { PrismaService } from "../prisma/prisma.service";

export function planningKey() {
  return process.env.OPEN_AI_KEY?.trim() || process.env.OPENAI_API_KEY?.trim();
}

function uncapped(ownerId: string) {
  return (
    Boolean(ownerId) && ownerId === process.env.PLANNING_UNMETERED_OWNER_ID
  );
}
export function availability(ownerId: string) {
  return {
    enabled:
      Boolean(planningKey()) &&
      (uncapped(ownerId) || Number(process.env.PLANNING_DAILY_CENTS) > 0),
    direct: uncapped(ownerId),
    search: process.env.PLANNING_WEB_SEARCH === "true",
  };
}

// One expiring lease per owner. A crashed worker cannot hold the next run
// indefinitely. A missing usage receipt retains the full reservation.
export async function withBudget<T>(
  db: PrismaService,
  ownerId: string,
  work: (budget: Budget) => Promise<T>
) {
  if (!availability(ownerId).enabled) {
    throw new ServiceUnavailableException("AI planning is disabled.");
  }
  const day = new Date().toISOString().slice(0, 10);
  const key = { ownerId, day };
  const lease = randomUUID();
  await db.planningBudget.upsert({
    where: { ownerId_day: key },
    create: key,
    update: { day },
  });
  const locked = await db.planningBudget.updateMany({
    where: {
      ...key,
      OR: [{ lease: null }, { leaseUntil: { lt: new Date() } }],
    },
    data: { lease, leaseUntil: new Date(Date.now() + 120_000) },
  });
  if (!locked.count) {
    throw new ConflictException("Another plan is in progress. Retry shortly.");
  }
  try {
    return await work(new Budget(db, { ...key, lease }));
  } finally {
    await db.planningBudget.updateMany({
      where: { ...key, lease },
      data: { lease: null, leaseUntil: null },
    });
  }
}

// Standard GPT-5.4 mini pricing in micro-USD. Reserve the full context
// window before each request, including tools, then refund unused capacity.
export class Budget {
  constructor(
    private readonly db: PrismaService,
    private readonly key: { ownerId: string; day: string; lease: string }
  ) {}
  async reserve(maxOutput: number, search: boolean) {
    if (uncapped(this.key.ownerId)) {
      return () => Promise.resolve();
    }
    const ceiling = Number(process.env.PLANNING_DAILY_CENTS) * 10_000;
    const cost = (input: number, output: number) =>
      Math.ceil(input * 0.75 + output * 4.5) + (search ? 10_000 : 0);
    const reserved = cost(400_000, maxOutput);
    const result = await this.db.planningBudget.updateMany({
      where: {
        ...this.key,
        leaseUntil: { gt: new Date() },
        microUsd: { lte: ceiling - reserved },
      },
      data: { microUsd: { increment: reserved } },
    });
    if (!result.count) {
      throw new HttpException(
        "Daily planning budget reached. Try again tomorrow or create a board manually.",
        429
      );
    }
    return async (input: number, output: number) => {
      const refund = reserved - cost(input, output);
      if (refund > 0) {
        await this.db.planningBudget.updateMany({
          where: this.key,
          data: { microUsd: { decrement: refund } },
        });
      }
    };
  }
}
