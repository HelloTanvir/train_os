-- AlterTable
ALTER TABLE "Exercise" ADD COLUMN     "elbowLoad" INTEGER,
ADD COLUMN     "hipLoad" INTEGER,
ADD COLUMN     "kneeLoad" INTEGER,
ADD COLUMN     "lowerBackLoad" INTEGER,
ADD COLUMN     "shoulderLoad" INTEGER,
ADD COLUMN     "wristLoad" INTEGER;

-- Null means nobody has scored the lift, which passes these checks. It must never be read as
-- "asks nothing of the joint", so there is no zero to confuse it with.
ALTER TABLE "Exercise"
  ADD CONSTRAINT "Exercise_joint_load_range"
    CHECK ("kneeLoad" BETWEEN 1 AND 3
       AND "hipLoad" BETWEEN 1 AND 3
       AND "lowerBackLoad" BETWEEN 1 AND 3
       AND "shoulderLoad" BETWEEN 1 AND 3
       AND "elbowLoad" BETWEEN 1 AND 3
       AND "wristLoad" BETWEEN 1 AND 3);
