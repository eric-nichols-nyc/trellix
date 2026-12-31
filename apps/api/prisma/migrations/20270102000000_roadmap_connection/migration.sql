-- CreateTable
CREATE TABLE "RoadmapConnection" (
    "boardId" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "sourceId" UUID NOT NULL,
    "filename" TEXT NOT NULL,
    "revision" TEXT NOT NULL,
    "requestHash" TEXT NOT NULL,
    "focus" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RoadmapConnection_pkey" PRIMARY KEY ("boardId")
);

-- CreateTable
CREATE TABLE "RoadmapMapping" (
    "id" TEXT NOT NULL,
    "boardId" TEXT NOT NULL,
    "line" INTEGER NOT NULL,
    "number" TEXT,
    "depth" INTEGER NOT NULL DEFAULT 0,
    "parentLine" INTEGER,
    "deferred" BOOLEAN NOT NULL DEFAULT false,
    "listId" TEXT,
    "cardId" TEXT,
    "checklistId" TEXT,
    "itemId" TEXT,

    CONSTRAINT "RoadmapMapping_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "RoadmapConnection_workspaceId_sourceId_key" ON "RoadmapConnection"("workspaceId", "sourceId");

-- CreateIndex
CREATE UNIQUE INDEX "RoadmapMapping_listId_key" ON "RoadmapMapping"("listId");

-- CreateIndex
CREATE UNIQUE INDEX "RoadmapMapping_cardId_key" ON "RoadmapMapping"("cardId");

-- CreateIndex
CREATE UNIQUE INDEX "RoadmapMapping_checklistId_key" ON "RoadmapMapping"("checklistId");

-- CreateIndex
CREATE UNIQUE INDEX "RoadmapMapping_itemId_key" ON "RoadmapMapping"("itemId");

-- CreateIndex
CREATE INDEX "RoadmapMapping_boardId_idx" ON "RoadmapMapping"("boardId");

-- AddForeignKey
ALTER TABLE "RoadmapConnection" ADD CONSTRAINT "RoadmapConnection_boardId_fkey" FOREIGN KEY ("boardId") REFERENCES "Board"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RoadmapMapping" ADD CONSTRAINT "RoadmapMapping_boardId_fkey" FOREIGN KEY ("boardId") REFERENCES "RoadmapConnection"("boardId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RoadmapMapping" ADD CONSTRAINT "RoadmapMapping_listId_fkey" FOREIGN KEY ("listId") REFERENCES "List"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RoadmapMapping" ADD CONSTRAINT "RoadmapMapping_cardId_fkey" FOREIGN KEY ("cardId") REFERENCES "Card"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RoadmapMapping" ADD CONSTRAINT "RoadmapMapping_checklistId_fkey" FOREIGN KEY ("checklistId") REFERENCES "Checklist"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RoadmapMapping" ADD CONSTRAINT "RoadmapMapping_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "CheckItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "RoadmapMapping" ADD CONSTRAINT "RoadmapMapping_one_target"
    CHECK (num_nonnulls("listId", "cardId", "checklistId", "itemId") = 1);
