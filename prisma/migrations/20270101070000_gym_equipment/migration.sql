-- CreateTable
CREATE TABLE "GymEquipment" (
    "userId" TEXT NOT NULL,
    "unit" "Unit" NOT NULL,
    "dumbbells" DOUBLE PRECISION[],
    "plates" DOUBLE PRECISION[],

    CONSTRAINT "GymEquipment_pkey" PRIMARY KEY ("userId","unit")
);

-- AddForeignKey
ALTER TABLE "GymEquipment" ADD CONSTRAINT "GymEquipment_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Prisma cannot express these. The same limits lib/validation has. `array_position` is there
-- because a NULL inside an array makes the other comparisons unknown, which a CHECK lets through.
ALTER TABLE "GymEquipment"
  ADD CONSTRAINT "GymEquipment_dumbbells_check" CHECK (
    "dumbbells" IS NOT NULL
    AND cardinality("dumbbells") <= 100
    AND array_position("dumbbells", NULL) IS NULL
    AND 0 < ALL ("dumbbells")
    AND 500 >= ALL ("dumbbells")
  ),
  ADD CONSTRAINT "GymEquipment_plates_check" CHECK (
    "plates" IS NOT NULL
    AND cardinality("plates") BETWEEN 1 AND 10
    AND array_position("plates", NULL) IS NULL
    AND 0 < ALL ("plates")
    AND 100 >= ALL ("plates")
  );

-- On with no policies and no grants: only the server reads or writes these.
ALTER TABLE "GymEquipment" ENABLE ROW LEVEL SECURITY;
