-- CreateEnum
CREATE TYPE "Role" AS ENUM ('SUPER_ADMIN', 'ADMIN', 'USER');

-- CreateEnum
CREATE TYPE "UserStatus" AS ENUM ('ACTIVE', 'BLOCKED');

-- CreateEnum
CREATE TYPE "Unit" AS ENUM ('KG', 'LB');

-- CreateEnum
CREATE TYPE "AdminActionType" AS ENUM ('BLOCK', 'UNBLOCK', 'DELETE', 'ROLE_CHANGE');

-- CreateEnum
CREATE TYPE "Equipment" AS ENUM ('BARBELL', 'DUMBBELL', 'MACHINE', 'CABLE', 'BODYWEIGHT', 'KETTLEBELL', 'BAND', 'OTHER');

-- CreateEnum
CREATE TYPE "Muscle" AS ENUM ('CHEST', 'BACK', 'FRONT_DELT', 'SIDE_DELT', 'REAR_DELT', 'BICEPS', 'TRICEPS', 'QUADS', 'HAMSTRINGS', 'GLUTES', 'CALVES', 'ABS', 'TRAPS', 'FOREARMS', 'LOWER_BACK', 'ADDUCTORS', 'ABDUCTORS', 'NECK');

-- CreateEnum
CREATE TYPE "MovementPattern" AS ENUM ('HORIZONTAL_PRESS', 'INCLINE_PRESS', 'VERTICAL_PRESS', 'HORIZONTAL_PULL', 'VERTICAL_PULL', 'LATERAL_RAISE', 'REAR_DELT', 'TRICEPS_PRESS', 'TRICEPS_STRETCH', 'CURL', 'CURL_STRETCH', 'SQUAT', 'HINGE', 'LUNGE', 'KNEE_EXTENSION', 'KNEE_FLEXION', 'CALF', 'ABS');

-- CreateEnum
CREATE TYPE "SlotRole" AS ENUM ('ANCHOR', 'SECONDARY', 'ISOLATION');

-- CreateEnum
CREATE TYPE "Experience" AS ENUM ('BEGINNER', 'INTERMEDIATE', 'ADVANCED');

-- CreateEnum
CREATE TYPE "ExerciseStatus" AS ENUM ('DRAFT', 'PUBLISHED');

-- CreateEnum
CREATE TYPE "ExerciseSource" AS ENUM ('CORE', 'IMPORTED', 'MANUAL');

-- CreateEnum
CREATE TYPE "GuideDepth" AS ENUM ('FULL', 'CUES_ONLY', 'IMPORTED');

-- CreateEnum
CREATE TYPE "MediaKind" AS ENUM ('LOOP', 'VIDEO', 'IMAGE');

-- CreateEnum
CREATE TYPE "Split" AS ENUM ('FULL_BODY_3', 'UPPER_LOWER_4', 'UPPER_LOWER_PPL_5', 'PPL_6');

-- CreateEnum
CREATE TYPE "ProgramStatus" AS ENUM ('ACTIVE', 'ARCHIVED', 'COMPLETED');

-- CreateEnum
CREATE TYPE "SessionStatus" AS ENUM ('IN_PROGRESS', 'COMPLETED', 'ABANDONED');

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "displayName" TEXT NOT NULL,
    "role" "Role" NOT NULL DEFAULT 'USER',
    "status" "UserStatus" NOT NULL DEFAULT 'ACTIVE',
    "unitPreference" "Unit" NOT NULL DEFAULT 'KG',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AdminAction" (
    "id" TEXT NOT NULL,
    "actorUserId" TEXT NOT NULL,
    "actorEmail" TEXT NOT NULL,
    "targetUserId" TEXT NOT NULL,
    "targetEmail" TEXT NOT NULL,
    "action" "AdminActionType" NOT NULL,
    "reason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AdminAction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Exercise" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "movementPattern" "MovementPattern",
    "primaryMuscle" "Muscle" NOT NULL,
    "secondaryMuscles" "Muscle"[],
    "equipment" "Equipment" NOT NULL,
    "fatigueCost" INTEGER NOT NULL DEFAULT 2,
    "isUnilateral" BOOLEAN NOT NULL DEFAULT false,
    "defaultRepLow" INTEGER NOT NULL,
    "defaultRepHigh" INTEGER NOT NULL,
    "isProgrammable" BOOLEAN NOT NULL DEFAULT false,
    "status" "ExerciseStatus" NOT NULL DEFAULT 'DRAFT',
    "source" "ExerciseSource" NOT NULL DEFAULT 'MANUAL',
    "sourceRef" TEXT,
    "importedAt" TIMESTAMP(3),
    "editedFields" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "editedAt" TIMESTAMP(3),
    "editedByUserId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Exercise_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ExerciseGuide" (
    "id" TEXT NOT NULL,
    "exerciseId" TEXT NOT NULL,
    "depth" "GuideDepth" NOT NULL,
    "steps" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "cues" JSONB NOT NULL DEFAULT '[]',
    "commonMistakes" JSONB NOT NULL DEFAULT '[]',
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ExerciseGuide_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ExerciseMedia" (
    "id" TEXT NOT NULL,
    "exerciseId" TEXT NOT NULL,
    "storagePath" TEXT NOT NULL,
    "kind" "MediaKind" NOT NULL,
    "angle" TEXT,
    "order" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ExerciseMedia_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MuscleGroup" (
    "muscle" "Muscle" NOT NULL,
    "weeklySetFloor" INTEGER NOT NULL,
    "weeklySetTarget" INTEGER NOT NULL,
    "weeklySetCeiling" INTEGER NOT NULL,

    CONSTRAINT "MuscleGroup_pkey" PRIMARY KEY ("muscle")
);

-- CreateTable
CREATE TABLE "Program" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "split" "Split" NOT NULL,
    "weeks" INTEGER NOT NULL,
    "currentWeek" INTEGER NOT NULL DEFAULT 1,
    "status" "ProgramStatus" NOT NULL DEFAULT 'ACTIVE',
    "generatedFromConfig" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "archivedAt" TIMESTAMP(3),

    CONSTRAINT "Program_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProgramDay" (
    "id" TEXT NOT NULL,
    "programId" TEXT NOT NULL,
    "dayIndex" INTEGER NOT NULL,
    "name" TEXT NOT NULL,

    CONSTRAINT "ProgramDay_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProgramSlot" (
    "id" TEXT NOT NULL,
    "programDayId" TEXT NOT NULL,
    "exerciseId" TEXT NOT NULL,
    "order" INTEGER NOT NULL,
    "role" "SlotRole" NOT NULL,
    "targetSets" INTEGER NOT NULL,
    "repRangeLow" INTEGER NOT NULL,
    "repRangeHigh" INTEGER NOT NULL,
    "restSeconds" INTEGER NOT NULL,
    "supersetGroup" TEXT,

    CONSTRAINT "ProgramSlot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VolumeAdjustment" (
    "id" TEXT NOT NULL,
    "programId" TEXT NOT NULL,
    "programDayId" TEXT NOT NULL,
    "weekIndex" INTEGER NOT NULL,
    "muscle" "Muscle" NOT NULL,
    "setDelta" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "sessionFeedbackId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VolumeAdjustment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SkippedDay" (
    "id" TEXT NOT NULL,
    "programDayId" TEXT NOT NULL,
    "weekIndex" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SkippedDay_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Session" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "programDayId" TEXT NOT NULL,
    "weekIndex" INTEGER NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endedAt" TIMESTAMP(3),
    "status" "SessionStatus" NOT NULL DEFAULT 'IN_PROGRESS',

    CONSTRAINT "Session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SetLog" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "exerciseId" TEXT NOT NULL,
    "programSlotId" TEXT,
    "setNumber" INTEGER NOT NULL,
    "weight" DOUBLE PRECISION NOT NULL,
    "reps" INTEGER NOT NULL,
    "rir" INTEGER NOT NULL,
    "isWarmup" BOOLEAN NOT NULL DEFAULT false,
    "completedAt" TIMESTAMP(3) NOT NULL,
    "clientId" TEXT NOT NULL,

    CONSTRAINT "SetLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SessionFeedback" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "pump" INTEGER NOT NULL,
    "soreness" INTEGER NOT NULL,
    "jointPain" INTEGER NOT NULL,
    "workload" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SessionFeedback_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BodyMetric" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "weight" DOUBLE PRECISION NOT NULL,
    "note" TEXT,

    CONSTRAINT "BodyMetric_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE INDEX "User_createdAt_idx" ON "User"("createdAt");

-- CreateIndex
CREATE INDEX "AdminAction_createdAt_idx" ON "AdminAction"("createdAt");

-- CreateIndex
CREATE INDEX "AdminAction_targetUserId_idx" ON "AdminAction"("targetUserId");

-- CreateIndex
CREATE UNIQUE INDEX "Exercise_slug_key" ON "Exercise"("slug");

-- CreateIndex
CREATE INDEX "Exercise_status_isProgrammable_idx" ON "Exercise"("status", "isProgrammable");

-- CreateIndex
CREATE INDEX "Exercise_primaryMuscle_idx" ON "Exercise"("primaryMuscle");

-- CreateIndex
CREATE INDEX "Exercise_movementPattern_idx" ON "Exercise"("movementPattern");

-- CreateIndex
CREATE UNIQUE INDEX "ExerciseGuide_exerciseId_key" ON "ExerciseGuide"("exerciseId");

-- CreateIndex
CREATE UNIQUE INDEX "ExerciseMedia_storagePath_key" ON "ExerciseMedia"("storagePath");

-- CreateIndex
CREATE UNIQUE INDEX "ExerciseMedia_exerciseId_order_key" ON "ExerciseMedia"("exerciseId", "order");

-- CreateIndex
CREATE INDEX "Program_userId_createdAt_idx" ON "Program"("userId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "ProgramDay_programId_dayIndex_key" ON "ProgramDay"("programId", "dayIndex");

-- CreateIndex
CREATE INDEX "ProgramSlot_exerciseId_idx" ON "ProgramSlot"("exerciseId");

-- CreateIndex
CREATE UNIQUE INDEX "ProgramSlot_programDayId_order_key" ON "ProgramSlot"("programDayId", "order");

-- CreateIndex
CREATE INDEX "VolumeAdjustment_programId_idx" ON "VolumeAdjustment"("programId");

-- CreateIndex
CREATE UNIQUE INDEX "VolumeAdjustment_programDayId_weekIndex_muscle_key" ON "VolumeAdjustment"("programDayId", "weekIndex", "muscle");

-- CreateIndex
CREATE UNIQUE INDEX "SkippedDay_programDayId_weekIndex_key" ON "SkippedDay"("programDayId", "weekIndex");

-- CreateIndex
CREATE INDEX "Session_userId_startedAt_idx" ON "Session"("userId", "startedAt");

-- CreateIndex
CREATE INDEX "Session_programDayId_idx" ON "Session"("programDayId");

-- CreateIndex
CREATE INDEX "SetLog_sessionId_idx" ON "SetLog"("sessionId");

-- CreateIndex
CREATE INDEX "SetLog_exerciseId_completedAt_idx" ON "SetLog"("exerciseId", "completedAt");

-- CreateIndex
CREATE UNIQUE INDEX "SetLog_sessionId_clientId_key" ON "SetLog"("sessionId", "clientId");

-- CreateIndex
CREATE UNIQUE INDEX "SessionFeedback_sessionId_key" ON "SessionFeedback"("sessionId");

-- CreateIndex
CREATE UNIQUE INDEX "BodyMetric_userId_date_key" ON "BodyMetric"("userId", "date");

-- AddForeignKey
ALTER TABLE "ExerciseGuide" ADD CONSTRAINT "ExerciseGuide_exerciseId_fkey" FOREIGN KEY ("exerciseId") REFERENCES "Exercise"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExerciseMedia" ADD CONSTRAINT "ExerciseMedia_exerciseId_fkey" FOREIGN KEY ("exerciseId") REFERENCES "Exercise"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Program" ADD CONSTRAINT "Program_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProgramDay" ADD CONSTRAINT "ProgramDay_programId_fkey" FOREIGN KEY ("programId") REFERENCES "Program"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProgramSlot" ADD CONSTRAINT "ProgramSlot_programDayId_fkey" FOREIGN KEY ("programDayId") REFERENCES "ProgramDay"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProgramSlot" ADD CONSTRAINT "ProgramSlot_exerciseId_fkey" FOREIGN KEY ("exerciseId") REFERENCES "Exercise"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VolumeAdjustment" ADD CONSTRAINT "VolumeAdjustment_programId_fkey" FOREIGN KEY ("programId") REFERENCES "Program"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VolumeAdjustment" ADD CONSTRAINT "VolumeAdjustment_programDayId_fkey" FOREIGN KEY ("programDayId") REFERENCES "ProgramDay"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VolumeAdjustment" ADD CONSTRAINT "VolumeAdjustment_sessionFeedbackId_fkey" FOREIGN KEY ("sessionFeedbackId") REFERENCES "SessionFeedback"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SkippedDay" ADD CONSTRAINT "SkippedDay_programDayId_fkey" FOREIGN KEY ("programDayId") REFERENCES "ProgramDay"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Session" ADD CONSTRAINT "Session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Session" ADD CONSTRAINT "Session_programDayId_fkey" FOREIGN KEY ("programDayId") REFERENCES "ProgramDay"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SetLog" ADD CONSTRAINT "SetLog_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "Session"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SetLog" ADD CONSTRAINT "SetLog_exerciseId_fkey" FOREIGN KEY ("exerciseId") REFERENCES "Exercise"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SetLog" ADD CONSTRAINT "SetLog_programSlotId_fkey" FOREIGN KEY ("programSlotId") REFERENCES "ProgramSlot"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SessionFeedback" ADD CONSTRAINT "SessionFeedback_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "Session"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BodyMetric" ADD CONSTRAINT "BodyMetric_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- ─────────────────────────────────────────────────────────────────────────────
-- Invariants Prisma's schema language cannot express.
--
-- These live in the database rather than only in application code because Prisma
-- reaches Postgres directly and RLS does not cover it (see the RLS migration).
-- A rule that only exists in a server action is a rule that a future server
-- action can forget.
-- ─────────────────────────────────────────────────────────────────────────────

-- §6: exactly one SUPER_ADMIN. A partial unique index makes a second one impossible
-- rather than merely discouraged.
CREATE UNIQUE INDEX "User_one_super_admin"
  ON "User" ("role") WHERE "role" = 'SUPER_ADMIN';

-- One active program per user, and one session in progress at a time. Both are
-- assumed all over the app; neither survives concurrent requests without this.
CREATE UNIQUE INDEX "Program_one_active_per_user"
  ON "Program" ("userId") WHERE "status" = 'ACTIVE';

CREATE UNIQUE INDEX "Session_one_in_progress_per_user"
  ON "Session" ("userId") WHERE "status" = 'IN_PROGRESS';

-- Library
ALTER TABLE "Exercise"
  ADD CONSTRAINT "Exercise_fatigue_cost_range" CHECK ("fatigueCost" BETWEEN 1 AND 3),
  ADD CONSTRAINT "Exercise_rep_range_ordered"
    CHECK ("defaultRepLow" >= 1 AND "defaultRepHigh" >= "defaultRepLow"),
  -- Nothing without a movement pattern can be programmable: the engine builds sessions
  -- out of patterns, so a null pattern means it has nothing to select the exercise for.
  ADD CONSTRAINT "Exercise_programmable_needs_pattern"
    CHECK (NOT "isProgrammable" OR "movementPattern" IS NOT NULL);

ALTER TABLE "MuscleGroup"
  ADD CONSTRAINT "MuscleGroup_budget_ordered"
    CHECK ("weeklySetFloor" >= 0
       AND "weeklySetTarget" >= "weeklySetFloor"
       AND "weeklySetCeiling" >= "weeklySetTarget");

-- Programs
ALTER TABLE "Program"
  ADD CONSTRAINT "Program_week_within_block"
    CHECK ("weeks" >= 1 AND "currentWeek" BETWEEN 1 AND "weeks");

ALTER TABLE "ProgramSlot"
  ADD CONSTRAINT "ProgramSlot_sane_prescription"
    CHECK ("targetSets" >= 1
       AND "repRangeLow" >= 1
       AND "repRangeHigh" >= "repRangeLow"
       AND "restSeconds" >= 0);

-- §7.9 clamps the autoregulation delta to [-2, +2]. Enforced here too, so a bug in the
-- engine cannot quietly write a program nobody can recover from.
ALTER TABLE "VolumeAdjustment"
  ADD CONSTRAINT "VolumeAdjustment_delta_clamped" CHECK ("setDelta" BETWEEN -2 AND 2);

-- Training log
ALTER TABLE "SetLog"
  ADD CONSTRAINT "SetLog_plausible"
    CHECK ("setNumber" >= 1 AND "reps" >= 1 AND "rir" >= 0 AND "weight" >= 0);

ALTER TABLE "SessionFeedback"
  ADD CONSTRAINT "SessionFeedback_scores_in_range"
    CHECK ("pump" BETWEEN 0 AND 2
       AND "soreness" BETWEEN 0 AND 2
       AND "jointPain" BETWEEN 0 AND 2
       AND "workload" BETWEEN 0 AND 2);

ALTER TABLE "BodyMetric"
  ADD CONSTRAINT "BodyMetric_weight_positive" CHECK ("weight" > 0);
