-- CreateTable
CREATE TABLE "PlanningRun" (
    "ownerId" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "fingerprint" TEXT NOT NULL,
    "decision" TEXT,
    "answersHash" TEXT,
    "boardId" TEXT,
    "revision" TEXT,
    "proposal" TEXT,
    "applied" TEXT,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "finished" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "PlanningRun_pkey" PRIMARY KEY ("ownerId","requestId")
);

-- CreateTable
CREATE TABLE "PlanningBudget" (
    "ownerId" TEXT NOT NULL,
    "day" TEXT NOT NULL,
    "microUsd" INTEGER NOT NULL DEFAULT 0,
    "lease" TEXT,
    "leaseUntil" TIMESTAMP(3),

    CONSTRAINT "PlanningBudget_pkey" PRIMARY KEY ("ownerId","day")
);

-- CreateIndex
CREATE INDEX "PlanningRun_expiresAt_idx" ON "PlanningRun"("expiresAt");

-- AddForeignKey
ALTER TABLE "PlanningRun" ADD CONSTRAINT "PlanningRun_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlanningBudget" ADD CONSTRAINT "PlanningBudget_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

