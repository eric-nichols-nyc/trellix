-- Keep existing ownership keys and the legacy mapping throughout the transition.
ALTER TABLE "User" ALTER COLUMN "clerkUserId" DROP NOT NULL,
  ADD COLUMN "authUserId" UUID;
CREATE UNIQUE INDEX "User_authUserId_key" ON "User"("authUserId");
