ALTER TYPE "MinistryRole" ADD VALUE 'READ_ONLY';

CREATE TYPE "MembershipStatus" AS ENUM ('PENDING', 'ACTIVE', 'BLOCKED');
ALTER TABLE "MinistryMembership"
  ADD COLUMN "status" "MembershipStatus" NOT NULL DEFAULT 'ACTIVE';

CREATE TABLE "SongFile" (
  "id" UUID NOT NULL,
  "songId" UUID NOT NULL,
  "fileName" TEXT NOT NULL,
  "contentType" TEXT NOT NULL,
  "fileData" BYTEA NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "SongFile_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "SongFile_songId_key" ON "SongFile"("songId");
ALTER TABLE "SongFile"
  ADD CONSTRAINT "SongFile_songId_fkey"
  FOREIGN KEY ("songId") REFERENCES "Song"("id") ON DELETE CASCADE ON UPDATE CASCADE;