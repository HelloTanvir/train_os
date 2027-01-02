import 'server-only'
import { z } from 'zod'
import type { TrendPoint } from '@/lib/insights/trends'
import { weekPrescription } from '@/lib/program/progression'
import { BUDGETED_MUSCLES, experienceSchema, type BudgetedMuscle } from '@/lib/validation/domain'
import { SECONDARY_SET_FRACTION } from '@/lib/training/volume'
import { Prisma } from '@/generated/prisma/client'
import { db } from './client'
import { e1rmSql } from './e1rm-sql'

const trendRowSchema = z.object({
  exerciseId: z.string(),
  sessionId: z.string(),
  startedAt: z.coerce.date(),
  e1rm: z.coerce.number(),
  averageRir: z.coerce.number(),
  weekIndex: z.number(),
  experience: experienceSchema,
})

/**
 * Estimated max and average effort, one point per session per exercise.
 *
 * Aggregated in Postgres rather than by shipping every set to Node: this is the query behind
 * a chart the user opens casually, and a lifter two blocks in has thousands of rows.
 *
 * `bodyWeightIds` are the lifts that move the whole body. Theirs count body weight as it was at the
 * time, or the first one known for sessions before it, and nothing when none was ever logged.
 */
export async function getTrendPoints(
  userId: string,
  exerciseIds: readonly string[],
  bodyWeightIds: readonly string[] = [],
): Promise<Map<string, TrendPoint[]>> {
  if (exerciseIds.length === 0) return new Map()

  const rows = await db().$queryRaw`
    SELECT
      l."exerciseId",
      l."sessionId",
      s."startedAt",
      MAX(${Prisma.raw(e1rmSql('l."weight" + COALESCE(b."weight", 0)'))}) AS "e1rm",
      AVG(l."rir") AS "averageRir",
      s."weekIndex",
      p."generatedFromConfig"->>'experience' AS "experience"
    FROM "SetLog" l
    JOIN "Session" s ON s."id" = l."sessionId"
    JOIN "ProgramDay" d ON d."id" = s."programDayId"
    JOIN "Program" p ON p."id" = d."programId"
    LEFT JOIN LATERAL (
      SELECT m."weight" FROM "BodyMetric" m
      WHERE m."userId" = s."userId"
        AND l."exerciseId" = ANY(${[...bodyWeightIds]}::text[])
      -- The latest up to that day, else the earliest after it.
      ORDER BY m."date" <= s."startedAt"::date DESC, ABS(m."date" - s."startedAt"::date)
      LIMIT 1
    ) b ON true
    WHERE s."userId" = ${userId}
      AND s."status" = 'COMPLETED'
      AND l."exerciseId" = ANY(${[...exerciseIds]}::text[])
      AND l."isWarmup" = false
      AND l."isDropSet" = false
    GROUP BY l."exerciseId", l."sessionId", s."startedAt", s."weekIndex", p."id"
    ORDER BY l."exerciseId", s."startedAt"
  `

  const parsed = z.array(trendRowSchema).parse(rows)
  const byExercise = new Map<string, TrendPoint[]>()

  for (const row of parsed) {
    const points = byExercise.get(row.exerciseId) ?? []
    const { rirLow, rirHigh } = weekPrescription(row.weekIndex, row.experience)
    points.push({
      sessionId: row.sessionId,
      date: row.startedAt,
      topSetE1rm: row.e1rm,
      averageRir: row.averageRir,
      plannedRir: (rirLow + rirHigh) / 2,
    })
    byExercise.set(row.exerciseId, points)
  }

  return byExercise
}

export interface ActualVolumeRow {
  muscle: BudgetedMuscle
  direct: number
  fractional: number
  total: number
}

/**
 * Sets actually performed in a window, counted the same way the plan counts them.
 *
 * Uses the same one-and-a-half rule as the ledger, because a planned figure and an actual
 * figure computed differently cannot be put side by side — which is the only thing anybody
 * wants to do with them.
 *
 * Prisma's typed API rather than raw SQL, unlike the two queries above. Those aggregate over
 * an unbounded history and belong in the database; this one is bounded to a week, so at most
 * a few hundred rows. It was raw SQL once and it crashed the page: `secondaryMuscles` is an
 * array of a custom enum, and the pg driver has no type parser for that OID, so it arrived as
 * the string `{TRICEPS,FRONT_DELT}` and failed its own schema. Hand-parsing a Postgres array
 * literal to save a join Prisma will do properly is not a trade worth making.
 */
export async function getActualVolume(
  userId: string,
  lookbackDays: number,
): Promise<Map<BudgetedMuscle, ActualVolumeRow>> {
  const since = new Date(Date.now() - lookbackDays * 24 * 60 * 60 * 1000)

  const sets = await db().setLog.findMany({
    where: {
      isWarmup: false,
      isDropSet: false,
      session: { userId, status: 'COMPLETED', startedAt: { gte: since } },
    },
    select: { exercise: { select: { primaryMuscle: true, secondaryMuscles: true } } },
  })

  const totals = new Map<BudgetedMuscle, ActualVolumeRow>(
    BUDGETED_MUSCLES.map((muscle) => [muscle, { muscle, direct: 0, fractional: 0, total: 0 }]),
  )

  for (const set of sets) {
    const primary = totals.get(set.exercise.primaryMuscle as BudgetedMuscle)
    if (primary) primary.direct += 1

    for (const muscle of set.exercise.secondaryMuscles) {
      const secondary = totals.get(muscle as BudgetedMuscle)
      if (secondary) secondary.fractional += SECONDARY_SET_FRACTION
    }
  }

  for (const row of totals.values()) row.total = row.direct + row.fractional
  return totals
}
