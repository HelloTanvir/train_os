-- AlterTable
ALTER TABLE "Program" ADD COLUMN     "rootProgramId" TEXT;

-- CreateIndex
CREATE INDEX "Program_rootProgramId_idx" ON "Program"("rootProgramId");
