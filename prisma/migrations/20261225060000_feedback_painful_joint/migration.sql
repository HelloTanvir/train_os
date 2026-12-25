-- CreateEnum
CREATE TYPE "Joint" AS ENUM ('KNEE', 'HIP', 'LOWER_BACK', 'SHOULDER', 'ELBOW', 'WRIST');

-- AlterTable
ALTER TABLE "SessionFeedback" ADD COLUMN     "painfulJoint" "Joint";

-- A joint is only asked for when the answer was real pain. A finish that is retried with a
-- different answer has to clear it, and this is what notices if it does not.
ALTER TABLE "SessionFeedback"
  ADD CONSTRAINT "SessionFeedback_joint_needs_pain"
    CHECK ("painfulJoint" IS NULL OR "jointPain" = 2);
