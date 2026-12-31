import type { OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { Injectable } from "@nestjs/common";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import { PrismaClient } from "../../generated/prisma/client";

@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  private pool: Pool | null = null;

  constructor() {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
      throw new Error("DATABASE_URL environment variable is required");
    }
    // Neon/serverless: use the *pooler* DATABASE_URL when possible. ETIMEDOUT on
    // `workspace.update` is almost always DB connectivity (wrong URL, cold start,
    // or firewall) — a longer connect timeout reduces flaky local dev failures.
    const pool = new Pool({
      connectionString,
      max: Number(process.env.DATABASE_POOL_MAX ?? 10),
      connectionTimeoutMillis: Number(
        process.env.DATABASE_CONNECT_TIMEOUT_MS ?? 20_000
      ),
      idleTimeoutMillis: 30_000,
    });
    const adapter = new PrismaPg(pool);
    super({ adapter });
    this.pool = pool;
  }

  private roadmapInstalled = false;

  // Existing databases can still serve ordinary boards before migration.
  // Cache only a positive result so a running server sees a new migration.
  async hasRoadmaps() {
    if (!this.roadmapInstalled) {
      const [row] = await this.$queryRaw<{ installed: boolean }[]>`
        SELECT to_regclass('public."RoadmapConnection"') IS NOT NULL AS installed`;
      this.roadmapInstalled = row.installed;
    }
    return this.roadmapInstalled;
  }

  private syncInstalled = false;

  // A 4.3 database can still serve protected boards before the 5.1 migration.
  async hasRoadmapSync() {
    if (!this.syncInstalled) {
      const [row] = await this.$queryRaw<{ installed: boolean }[]>`
        SELECT EXISTS (SELECT 1 FROM pg_attribute
          WHERE attrelid = to_regclass('public."RoadmapConnection"')
          AND attname = 'syncedAt' AND NOT attisdropped) AS installed`;
      this.syncInstalled = row.installed;
    }
    return this.syncInstalled;
  }

  async onModuleInit() {
    await this.$connect();
  }

  async onModuleDestroy() {
    await this.$disconnect();
    if (this.pool) {
      await this.pool.end();
      this.pool = null;
    }
  }
}
