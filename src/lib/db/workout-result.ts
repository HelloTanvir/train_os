import 'server-only'
import { z } from 'zod'
import { beatenLifts, type BeatenLift } from '@/lib/insights/workout-result'
import { DELOAD_WEEKS } from '@/lib/program/progression'
import { volumeLoad } from '@/lib/training/volume'
import { db } from './client'
import { E1RM_SQL } from './e1rm-sql'
import { bestSetRowSchema, getPersonalBests, type BestSet } from './sessions'

const MINUTE_MS = 60_000

/** Past this the workout was left open, and its length says nothing. */
const LONGEST_WORKOUT_MINUTES = 300

export interface WorkoutResult {
  /** Null when it was not finished around the time it was done. */
  minutes: number | null
  sets: number
  reps: number
  /** In the user's unit. Zero when every lift was done without weight. */
  lifted: number
  beaten: BeatenLift[]
}

/** What a finished workout came to. Drop sets are left out, as they are from every total. */
export async function getWorkoutResult(userId: string, id: string): Promise<WorkoutResult | null> {
  const session = await db().session.findFirst({
    where: { id, userId, status: 'COMPLETED' },
    select: {
      startedAt: true,
      endedAt: true,
      setLogs: {
        where: { isWarmup: false, isDropSet: false },
        orderBy: [{ completedAt: 'asc' }, { setNumber: 'asc' }],
        select: {
          exerciseId: true,
          weight: true,
          reps: true,
          rir: true,
          exercise: { select: { name: true } },
        },
      },
    },
  })
  if (!session) return null

  const { startedAt, endedAt, setLogs } = session
  const names = new Map(setLogs.map((set) => [set.exerciseId, set.exercise.name]))
  const exerciseIds = [...names.keys()]
  const [lastTime, bests] = await Promise.all([
    getLastTimeBests(userId, exerciseIds, startedAt),
    getPersonalBests(userId, exerciseIds, startedAt),
  ])
  const before = new Map(
    exerciseIds.map((exerciseId) => [
      exerciseId,
      { lastTime: lastTime.get(exerciseId) ?? null, best: bests.get(exerciseId) ?? null },
    ]),
  )
  const lifts = [...names].map(([exerciseId, name]) => ({
    exerciseId,
    name,
    sets: setLogs
      .filter((set) => set.exerciseId === exerciseId)
      .map(({ weight, reps, rir }) => ({ weight, reps, rir })),
  }))
  const minutes = endedAt && Math.round((endedAt.getTime() - startedAt.getTime()) / MINUTE_MS)

  return {
    minutes: minutes && minutes <= LONGEST_WORKOUT_MINUTES ? minutes : null,
    sets: setLogs.length,
    reps: setLogs.reduce((total, set) => total + set.reps, 0),
    lifted: volumeLoad(setLogs),
    beaten: beatenLifts(lifts, before),
  }
}

/** The best set of each lift in the last workout that had it before then, easy weeks left out. */
async function getLastTimeBests(
  userId: string,
  exerciseIds: readonly string[],
  before: Date,
): Promise<Map<string, BestSet>> {
  if (exerciseIds.length === 0) return new Map()
  const rows = await db().$queryRawUnsafe(
    `
    SELECT DISTINCT ON (l."exerciseId") l."exerciseId", l."weight", l."reps", l."rir"
    FROM "SetLog" l
    JOIN "Session" s ON s."id" = l."sessionId"
    WHERE s."userId" = $1
      AND s."status" = 'COMPLETED'
      AND s."startedAt" < $3
      AND s."weekIndex" <> ALL($4::int[])
      AND l."exerciseId" = ANY($2::text[])
      AND l."isWarmup" = false
      AND l."isDropSet" = false
    ORDER BY l."exerciseId", s."startedAt" DESC, ${E1RM_SQL} DESC, (l."reps" + l."rir") DESC
  `,
    userId,
    [...exerciseIds],
    before,
    [...DELOAD_WEEKS],
  )
  return new Map(
    z
      .array(bestSetRowSchema)
      .parse(rows)
      .map(({ exerciseId, ...set }) => [exerciseId, set]),
  )
}
