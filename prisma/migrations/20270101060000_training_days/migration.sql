-- AlterEnum
ALTER TYPE "Split" ADD VALUE 'FULL_BODY_2' BEFORE 'FULL_BODY_3';

-- AlterTable
ALTER TABLE "User" ADD COLUMN "trainingDays" INTEGER[] DEFAULT ARRAY[]::INTEGER[];

-- Prisma cannot express this. Weekdays as JavaScript numbers them, Sunday first, or none at all.
ALTER TABLE "User"
  ADD CONSTRAINT "User_trainingDays_check"
  CHECK ("trainingDays" IS NOT NULL AND "trainingDays" <@ ARRAY[0, 1, 2, 3, 4, 5, 6] AND cardinality("trainingDays") <= 6);
