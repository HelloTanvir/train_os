import 'server-only'
import { z } from 'zod'
import type { TrendPoint } from '@/lib/insights/trends'
import { BUDGETED_MUSCLES, type BudgetedMuscle } from '@/lib/validation/domain'
import { SECONDARY_SET_FRACTION } from '@/lib/training/volume'
import { db } from './client'

const trendRowSchema = z.object({
  exerciseId: z.string(),
  sessionId: z.string(),
  startedAt: z.coerce.date(),
  e1rm: z.coerce.number(),
  averageRir: z.coerce.number(),
})

/**
 * Estimated max and average effort, one point per session per exercise.
 *
 * Aggregated in Postgres rather than by shipping every set to Node: this is the query behind
 * a chart the user opens casually, and a lifter two blocks in has thousands of rows.
 */
export async function getTrendPoints(
  userId: string,
  exerciseIds: readonly string[],
): Promise<Map<string, TrendPoint[]>> {
  if (exerciseIds.length === 0) return new Map()

  const rows = await db().$queryRaw`
    SELECT
      l."exerciseId",
      l."sessionId",
      s."startedAt",
      MAX(l."weight" * (1 + (l."reps" + l."rir") / 30.0)) AS "e1rm",
      AVG(l."rir") AS "averageRir"
    FROM "SetLog" l
    JOIN "Session" s ON s."id" = l."sessionId"
    WHERE s."userId" = ${userId}
      AND s."status" = 'COMPLETED'
      AND l."exerciseId" = ANY(${[...exerciseIds]}::text[])
      AND l."isWarmup" = false
    GROUP BY l."exerciseId", l."sessionId", s."startedAt"
    ORDER BY l."exerciseId", s."startedAt"
  `

  const parsed = z.array(trendRowSchema).parse(rows)
  const byExercise = new Map<string, TrendPoint[]>()

  for (const row of parsed) {
    const points = byExercise.get(row.exerciseId) ?? []
    points.push({
      sessionId: row.sessionId,
      date: row.startedAt,
      topSetE1rm: row.e1rm,
      averageRir: row.averageRir,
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

const actualRowSchema = z.object({
  primaryMuscle: z.string(),
  secondaryMuscles: z.array(z.string()),
  sets: z.coerce.number(),
})

/**
 * Sets actually performed in a window, counted the same way the plan counts them.
 *
 * Uses the same one-and-a-half rule as the ledger, because a planned figure and an actual
 * figure computed differently cannot be put side by side — which is the only thing anybody
 * wants to do with them.
 */
export async function getActualVolume(
  userId: string,
  lookbackDays: number,
): Promise<Map<BudgetedMuscle, ActualVolumeRow>> {
  const since = new Date(Date.now() - lookbackDays * 24 * 60 * 60 * 1000)

  const rows = await db().$queryRaw`
    SELECT e."primaryMuscle", e."secondaryMuscles", COUNT(*)::int AS "sets"
    FROM "SetLog" l
    JOIN "Session" s ON s."id" = l."sessionId"
    JOIN "Exercise" e ON e."id" = l."exerciseId"
    WHERE s."userId" = ${userId}
      AND s."status" = 'COMPLETED'
      AND s."startedAt" >= ${since}
      AND l."isWarmup" = false
    GROUP BY e."primaryMuscle", e."secondaryMuscles"
  `

  const parsed = z.array(actualRowSchema).parse(rows)
  const totals = new Map<BudgetedMuscle, ActualVolumeRow>(
    BUDGETED_MUSCLES.map((muscle) => [muscle, { muscle, direct: 0, fractional: 0, total: 0 }]),
  )

  for (const row of parsed) {
    const primary = totals.get(row.primaryMuscle as BudgetedMuscle)
    if (primary) primary.direct += row.sets

    for (const muscle of row.secondaryMuscles) {
      const secondary = totals.get(muscle as BudgetedMuscle)
      if (secondary) secondary.fractional += row.sets * SECONDARY_SET_FRACTION
    }
  }

  for (const row of totals.values()) row.total = row.direct + row.fractional
  return totals
}
