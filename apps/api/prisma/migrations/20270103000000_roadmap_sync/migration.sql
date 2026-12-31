-- A newly connected board has never been synced.
ALTER TABLE "RoadmapConnection" ADD COLUMN "syncedAt" TIMESTAMP(3);
