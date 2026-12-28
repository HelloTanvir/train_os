-- CreateTable
CREATE TABLE "ImportedWorkout" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL,
    "endedAt" TIMESTAMP(3),

    CONSTRAINT "ImportedWorkout_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ImportedSet" (
    "id" TEXT NOT NULL,
    "workoutId" TEXT NOT NULL,
    "exerciseId" TEXT,
    "liftName" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "weight" DOUBLE PRECISION NOT NULL,
    "reps" INTEGER NOT NULL,
    "rir" INTEGER,
    "isWarmup" BOOLEAN NOT NULL,

    CONSTRAINT "ImportedSet_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ImportedWorkout_userId_startedAt_key" ON "ImportedWorkout"("userId", "startedAt");

-- CreateIndex
CREATE INDEX "ImportedSet_exerciseId_idx" ON "ImportedSet"("exerciseId");

-- CreateIndex
CREATE UNIQUE INDEX "ImportedSet_workoutId_position_key" ON "ImportedSet"("workoutId", "position");

-- AddForeignKey
ALTER TABLE "ImportedWorkout" ADD CONSTRAINT "ImportedWorkout_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ImportedSet" ADD CONSTRAINT "ImportedSet_workoutId_fkey" FOREIGN KEY ("workoutId") REFERENCES "ImportedWorkout"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ImportedSet" ADD CONSTRAINT "ImportedSet_exerciseId_fkey" FOREIGN KEY ("exerciseId") REFERENCES "Exercise"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Prisma cannot express these. The same limits a logged set has in lib/validation.
ALTER TABLE "ImportedSet"
  ADD CONSTRAINT "ImportedSet_weight_check" CHECK ("weight" >= 0),
  ADD CONSTRAINT "ImportedSet_reps_check" CHECK ("reps" >= 1),
  ADD CONSTRAINT "ImportedSet_rir_check" CHECK ("rir" BETWEEN 0 AND 10);

-- On with no policies and no grants: only the server reads or writes these.
ALTER TABLE "ImportedWorkout" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ImportedSet" ENABLE ROW LEVEL SECURITY;
