-- CreateTable
CREATE TABLE "PainfulLift" (
    "sessionFeedbackId" TEXT NOT NULL,
    "exerciseId" TEXT NOT NULL,

    CONSTRAINT "PainfulLift_pkey" PRIMARY KEY ("sessionFeedbackId","exerciseId")
);

-- CreateIndex
CREATE INDEX "PainfulLift_exerciseId_idx" ON "PainfulLift"("exerciseId");

-- AddForeignKey
ALTER TABLE "PainfulLift" ADD CONSTRAINT "PainfulLift_sessionFeedbackId_fkey" FOREIGN KEY ("sessionFeedbackId") REFERENCES "SessionFeedback"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PainfulLift" ADD CONSTRAINT "PainfulLift_exerciseId_fkey" FOREIGN KEY ("exerciseId") REFERENCES "Exercise"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Owner reads, server writes, as for the feedback it belongs to.
ALTER TABLE "PainfulLift" ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON "PainfulLift" TO authenticated;

CREATE POLICY "owner_reads_painful_lift" ON "PainfulLift"
  FOR SELECT TO authenticated USING (
    EXISTS (
      SELECT 1 FROM "SessionFeedback" f
      JOIN "Session" s ON s."id" = f."sessionId"
      WHERE f."id" = "PainfulLift"."sessionFeedbackId" AND s."userId" = auth.uid()::text
    )
  );
