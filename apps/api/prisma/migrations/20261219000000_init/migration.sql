-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "MinistryRole" AS ENUM ('ADMIN', 'LEADER', 'MUSICIAN', 'VISITOR');
CREATE TYPE "AssignmentStatus" AS ENUM ('CONFIRMED', 'PENDING', 'DECLINED');
CREATE TYPE "EventStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'CANCELLED');
CREATE TYPE "SongLinkType" AS ENUM ('CHORDS', 'LYRICS', 'VIDEO', 'AUDIO', 'OTHER');

-- CreateTable
CREATE TABLE "User" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Ministry" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Ministry_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "MinistryMembership" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "ministryId" UUID NOT NULL,
    "role" "MinistryRole" NOT NULL DEFAULT 'MUSICIAN',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "MinistryMembership_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Skill" (
    "id" UUID NOT NULL,
    "ministryId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    CONSTRAINT "Skill_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "MemberSkill" (
    "membershipId" UUID NOT NULL,
    "skillId" UUID NOT NULL,
    CONSTRAINT "MemberSkill_pkey" PRIMARY KEY ("membershipId", "skillId")
);

CREATE TABLE "Song" (
    "id" UUID NOT NULL,
    "ministryId" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "artist" TEXT,
    "key" TEXT,
    "bpm" INTEGER,
    "durationSeconds" INTEGER,
    "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Song_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "SongLink" (
    "id" UUID NOT NULL,
    "songId" UUID NOT NULL,
    "type" "SongLinkType" NOT NULL,
    "url" TEXT NOT NULL,
    "label" TEXT,
    CONSTRAINT "SongLink_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Event" (
    "id" UUID NOT NULL,
    "ministryId" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "startsAt" TIMESTAMP(3) NOT NULL,
    "location" TEXT,
    "status" "EventStatus" NOT NULL DEFAULT 'DRAFT',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Event_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "EventAssignment" (
    "id" UUID NOT NULL,
    "eventId" UUID NOT NULL,
    "membershipId" UUID NOT NULL,
    "skillId" UUID NOT NULL,
    "status" "AssignmentStatus" NOT NULL DEFAULT 'PENDING',
    CONSTRAINT "EventAssignment_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "SetlistItem" (
    "id" UUID NOT NULL,
    "eventId" UUID NOT NULL,
    "songId" UUID NOT NULL,
    "position" INTEGER NOT NULL,
    CONSTRAINT "SetlistItem_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "EventScheduleItem" (
    "id" UUID NOT NULL,
    "eventId" UUID NOT NULL,
    "position" INTEGER NOT NULL,
    "startsAt" TIMESTAMP(3),
    "title" TEXT NOT NULL,
    CONSTRAINT "EventScheduleItem_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");
CREATE UNIQUE INDEX "Ministry_slug_key" ON "Ministry"("slug");
CREATE INDEX "MinistryMembership_ministryId_role_idx" ON "MinistryMembership"("ministryId", "role");
CREATE UNIQUE INDEX "MinistryMembership_userId_ministryId_key" ON "MinistryMembership"("userId", "ministryId");
CREATE UNIQUE INDEX "Skill_ministryId_name_key" ON "Skill"("ministryId", "name");
CREATE INDEX "Song_ministryId_title_idx" ON "Song"("ministryId", "title");
CREATE INDEX "Event_ministryId_startsAt_idx" ON "Event"("ministryId", "startsAt");
CREATE INDEX "EventAssignment_eventId_status_idx" ON "EventAssignment"("eventId", "status");
CREATE UNIQUE INDEX "EventAssignment_eventId_membershipId_skillId_key" ON "EventAssignment"("eventId", "membershipId", "skillId");
CREATE UNIQUE INDEX "SetlistItem_eventId_position_key" ON "SetlistItem"("eventId", "position");
CREATE UNIQUE INDEX "EventScheduleItem_eventId_position_key" ON "EventScheduleItem"("eventId", "position");

-- AddForeignKey
ALTER TABLE "MinistryMembership" ADD CONSTRAINT "MinistryMembership_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "MinistryMembership" ADD CONSTRAINT "MinistryMembership_ministryId_fkey" FOREIGN KEY ("ministryId") REFERENCES "Ministry"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Skill" ADD CONSTRAINT "Skill_ministryId_fkey" FOREIGN KEY ("ministryId") REFERENCES "Ministry"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "MemberSkill" ADD CONSTRAINT "MemberSkill_membershipId_fkey" FOREIGN KEY ("membershipId") REFERENCES "MinistryMembership"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "MemberSkill" ADD CONSTRAINT "MemberSkill_skillId_fkey" FOREIGN KEY ("skillId") REFERENCES "Skill"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Song" ADD CONSTRAINT "Song_ministryId_fkey" FOREIGN KEY ("ministryId") REFERENCES "Ministry"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SongLink" ADD CONSTRAINT "SongLink_songId_fkey" FOREIGN KEY ("songId") REFERENCES "Song"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Event" ADD CONSTRAINT "Event_ministryId_fkey" FOREIGN KEY ("ministryId") REFERENCES "Ministry"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "EventAssignment" ADD CONSTRAINT "EventAssignment_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "Event"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "EventAssignment" ADD CONSTRAINT "EventAssignment_membershipId_fkey" FOREIGN KEY ("membershipId") REFERENCES "MinistryMembership"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "EventAssignment" ADD CONSTRAINT "EventAssignment_skillId_fkey" FOREIGN KEY ("skillId") REFERENCES "Skill"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "SetlistItem" ADD CONSTRAINT "SetlistItem_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "Event"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SetlistItem" ADD CONSTRAINT "SetlistItem_songId_fkey" FOREIGN KEY ("songId") REFERENCES "Song"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "EventScheduleItem" ADD CONSTRAINT "EventScheduleItem_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "Event"("id") ON DELETE CASCADE ON UPDATE CASCADE;