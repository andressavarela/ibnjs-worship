ALTER TABLE "EventAssignment" DROP CONSTRAINT "EventAssignment_skillId_fkey";
ALTER TABLE "EventAssignment" ALTER COLUMN "skillId" DROP NOT NULL;
ALTER TABLE "EventAssignment"
  ADD CONSTRAINT "EventAssignment_skillId_fkey"
  FOREIGN KEY ("skillId") REFERENCES "Skill"("id") ON DELETE SET NULL ON UPDATE CASCADE;