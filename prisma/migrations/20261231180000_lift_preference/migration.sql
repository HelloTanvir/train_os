-- CreateTable
CREATE TABLE "LiftPreference" (
    "userId" TEXT NOT NULL,
    "exerciseId" TEXT NOT NULL,
    "isAvoided" BOOLEAN NOT NULL DEFAULT false,
    "note" TEXT,

    CONSTRAINT "LiftPreference_pkey" PRIMARY KEY ("userId","exerciseId")
);

-- CreateIndex
CREATE INDEX "LiftPreference_exerciseId_idx" ON "LiftPreference"("exerciseId");

-- AddForeignKey
ALTER TABLE "LiftPreference" ADD CONSTRAINT "LiftPreference_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LiftPreference" ADD CONSTRAINT "LiftPreference_exerciseId_fkey" FOREIGN KEY ("exerciseId") REFERENCES "Exercise"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Prisma cannot express this. The same limit lib/validation has.
ALTER TABLE "LiftPreference"
  ADD CONSTRAINT "LiftPreference_note_check" CHECK (char_length("note") BETWEEN 1 AND 300);

-- On with no policies and no grants: only the server reads or writes these.
ALTER TABLE "LiftPreference" ENABLE ROW LEVEL SECURITY;
