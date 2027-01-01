-- AlterTable
ALTER TABLE "ProgramSlot" ADD COLUMN "hasDropSet" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "SetLog" ADD COLUMN "isDropSet" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "ImportedSet" ADD COLUMN "isDropSet" BOOLEAN NOT NULL DEFAULT false;
