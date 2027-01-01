import 'server-only'
import { z } from 'zod'
import type { HistoryImport, ImportedWorkoutInput } from '@/lib/validation/history'
import { matchLifts } from '@/lib/history/match'
import { isDeloadWeek } from '@/lib/program/progression'
import { convertLoad } from '@/lib/training/load'
import type { Unit } from '@/lib/validation/domain'
import { db } from './client'

/** After this long an old weight says little about today's. A product choice, not a finding. */
const USEFUL_WEEKS = 26

const MINUTE_MS = 60_000

export interface ImportSummary {
  workouts: number
  sets: number
  from: Date
  to: Date
}

export async function getImportSummary(userId: string): Promise<ImportSummary | null> {
  const [span, sets] = await Promise.all([
    db().importedWorkout.aggregate({
      where: { userId },
      _count: true,
      _min: { startedAt: true },
      _max: { startedAt: true },
    }),
    db().importedSet.count({ where: { workout: { userId } } }),
  ])
  const from = span._min.startedAt
  const to = span._max.startedAt
  return from && to ? { workouts: span._count, sets, from, to } : null
}

export interface LiftChoices {
  matches: Record<string, string>
  exercises: { id: string; name: string }[]
}

/** Ledger's lifts, and which of them these names are. */
export async function findLiftChoices(names: readonly string[]): Promise<LiftChoices> {
  const exercises = await db().exercise.findMany({
    where: { status: 'PUBLISHED' },
    orderBy: { name: 'asc' },
    select: { id: true, slug: true, name: true, equipment: true, source: true },
  })
  return {
    matches: matchLifts(names, exercises),
    exercises: exercises.map(({ id, name }) => ({ id, name })),
  }
}

/**
 * Saves workouts from another app, replacing any imported before with the same start time.
 *
 * Replacing is what makes a repeat harmless, and lets a second import correct a wrong match.
 * A workout Ledger itself recorded is left out, so its own export can be read back without
 * counting everything twice. Returns how many were saved.
 */
export async function importWorkouts(
  user: { id: string; unitPreference: Unit },
  { unit, workouts, matches }: HistoryImport,
): Promise<number> {
  const userId = user.id
  const starts = workouts.map((workout) => workout.startedAt.getTime())

  const [recorded, known] = await Promise.all([
    db().session.findMany({
      where: {
        userId,
        startedAt: {
          gte: new Date(Math.min(...starts)),
          lt: new Date(Math.max(...starts) + MINUTE_MS),
        },
      },
      select: { startedAt: true },
    }),
    db().exercise.findMany({
      where: { id: { in: Object.values(matches) }, status: 'PUBLISHED' },
      select: { id: true },
    }),
  ])

  // The file keeps minutes, a session keeps milliseconds.
  const minute = (date: Date) => Math.floor(date.getTime() / MINUTE_MS)
  const inLedger = new Set(recorded.map((session) => minute(session.startedAt)))
  const knownIds = new Set(known.map((exercise) => exercise.id))

  const rows = workouts
    .filter((workout) => !inLedger.has(minute(workout.startedAt)))
    .map((workout) => ({ ...workout, id: crypto.randomUUID() }))

  await db().$transaction([
    db().importedWorkout.deleteMany({
      where: { userId, startedAt: { in: rows.map((row) => row.startedAt) } },
    }),
    db().importedWorkout.createMany({
      data: rows.map(({ id, title, startedAt, endedAt }) => ({
        id,
        userId,
        title,
        startedAt,
        endedAt,
      })),
    }),
    db().importedSet.createMany({
      data: rows.flatMap(({ id, sets }) =>
        sets.map((set, position) => {
          const exerciseId = matches[set.liftName]
          return {
            ...set,
            workoutId: id,
            position,
            weight: convertLoad(set.weight, unit, user.unitPreference),
            exerciseId: exerciseId && knownIds.has(exerciseId) ? exerciseId : null,
          }
        }),
      ),
    }),
  ])
  return rows.length
}

export async function deleteImportedHistory(userId: string): Promise<void> {
  await db().importedWorkout.deleteMany({ where: { userId } })
}

export interface ImportedPerformanceSet {
  weight: number
  reps: number
  rir: number | null
}

/**
 * The working sets of the last imported workout with each lift, if it is recent enough to go on.
 *
 * A lift the user has since named as painful is left out: the suggestion comes from before it
 * hurt, and pain comes first.
 */
export async function getImportedPerformance(
  userId: string,
  exerciseIds: readonly string[],
): Promise<Map<string, ImportedPerformanceSet[]>> {
  const since = new Date(Date.now() - USEFUL_WEEKS * 7 * 24 * 60 * MINUTE_MS)
  const isWorkingSet = {
    isWarmup: false,
    isDropSet: false,
    workout: { userId, startedAt: { gte: since } },
  }

  const latest = await db().exercise.findMany({
    where: {
      id: { in: [...exerciseIds] },
      importedSets: { some: isWorkingSet },
      painReports: { none: { sessionFeedback: { session: { userId } } } },
    },
    select: {
      id: true,
      importedSets: {
        where: isWorkingSet,
        orderBy: { workout: { startedAt: 'desc' } },
        take: 1,
        select: { workoutId: true },
      },
    },
  })
  if (latest.length === 0) return new Map()

  const sets = await db().importedSet.findMany({
    where: {
      isWarmup: false,
      isDropSet: false,
      OR: latest.flatMap(({ id, importedSets }) =>
        importedSets.map(({ workoutId }) => ({ exerciseId: id, workoutId })),
      ),
    },
    orderBy: { position: 'asc' },
    select: { exerciseId: true, weight: true, reps: true, rir: true },
  })
  return new Map(
    latest.map(({ id }) => [
      id,
      sets
        .filter((set) => set.exerciseId === id)
        .map(({ weight, reps, rir }) => ({ weight, reps, rir })),
    ]),
  )
}

/** Everything the user has trained, imported or logged here, oldest first. */
export async function getFullHistory(userId: string): Promise<ImportedWorkoutInput[]> {
  const [imported, sessions] = await Promise.all([
    db().importedWorkout.findMany({
      where: { userId },
      select: {
        title: true,
        startedAt: true,
        endedAt: true,
        sets: {
          orderBy: { position: 'asc' },
          select: {
            liftName: true,
            weight: true,
            reps: true,
            rir: true,
            isWarmup: true,
            isDropSet: true,
          },
        },
      },
    }),
    db().session.findMany({
      where: { userId, status: 'COMPLETED', setLogs: { some: {} } },
      select: {
        startedAt: true,
        endedAt: true,
        programDay: { select: { name: true } },
        setLogs: {
          orderBy: [{ completedAt: 'asc' }, { setNumber: 'asc' }],
          select: {
            weight: true,
            reps: true,
            rir: true,
            isWarmup: true,
            isDropSet: true,
            exercise: { select: { name: true } },
          },
        },
      },
    }),
  ])

  const logged = sessions.map(({ programDay, setLogs, ...session }) => ({
    ...session,
    title: programDay.name,
    sets: setLogs.map(({ exercise, ...set }) => ({ ...set, liftName: exercise.name })),
  }))
  return [...imported, ...logged].sort((a, b) => a.startedAt.getTime() - b.startedAt.getTime())
}

/** More than a whole block of a lift done once a week, and still a short scroll. */
const SESSIONS_SHOWN = 10

export interface LiftSession {
  /** When it started, as an ISO string: the phone formats it for where it is. */
  startedAt: string
  isDeload: boolean
  sets: { weight: number; reps: number; isDropSet: boolean }[]
}

const liftSetRowSchema = z.object({
  exerciseId: z.string(),
  workoutId: z.string(),
  startedAt: z.date(),
  weekIndex: z.number().int().nullable(),
  weight: z.number(),
  reps: z.number().int(),
  isDropSet: z.boolean(),
})

/**
 * The last workouts with each lift, newest first, imported ones included.
 *
 * For reading, not for working anything out: progression has its own rules for which session counts
 * as last time. Ranked in the database, for the reason getPreviousPerformance is.
 */
export async function getLiftSessions(
  userId: string,
  exerciseIds: readonly string[],
): Promise<Map<string, LiftSession[]>> {
  if (exerciseIds.length === 0) return new Map()

  const rows = await db().$queryRaw`
    WITH performed AS (
      SELECT l."exerciseId", s."id" AS "workoutId", s."startedAt", s."weekIndex",
        l."weight", l."reps", l."isDropSet", l."completedAt" AS "doneAt", l."setNumber" AS "position"
      FROM "SetLog" l
      JOIN "Session" s ON s."id" = l."sessionId"
      WHERE s."userId" = ${userId}
        AND s."status" = 'COMPLETED'
        AND l."exerciseId" = ANY(${[...exerciseIds]}::text[])
        AND l."isWarmup" = false
      UNION ALL
      SELECT i."exerciseId", w."id", w."startedAt", NULL,
        i."weight", i."reps", i."isDropSet", w."startedAt", i."position"
      FROM "ImportedSet" i
      JOIN "ImportedWorkout" w ON w."id" = i."workoutId"
      WHERE w."userId" = ${userId}
        AND i."exerciseId" = ANY(${[...exerciseIds]}::text[])
        AND i."isWarmup" = false
    ), ranked AS (
      SELECT *, DENSE_RANK() OVER (
        PARTITION BY "exerciseId" ORDER BY "startedAt" DESC, "workoutId"
      ) AS "recency"
      FROM performed
    )
    SELECT "exerciseId", "workoutId", "startedAt", "weekIndex", "weight", "reps", "isDropSet"
    FROM ranked
    WHERE "recency" <= ${SESSIONS_SHOWN}
    ORDER BY "exerciseId", "recency", "doneAt", "position"
  `

  const byLift = new Map<string, Map<string, LiftSession>>()
  for (const row of z.array(liftSetRowSchema).parse(rows)) {
    const sessions = byLift.get(row.exerciseId) ?? new Map<string, LiftSession>()
    const session = sessions.get(row.workoutId) ?? {
      startedAt: row.startedAt.toISOString(),
      isDeload: row.weekIndex !== null && isDeloadWeek(row.weekIndex),
      sets: [],
    }
    session.sets.push({ weight: row.weight, reps: row.reps, isDropSet: row.isDropSet })
    sessions.set(row.workoutId, session)
    byLift.set(row.exerciseId, sessions)
  }
  return new Map([...byLift].map(([id, sessions]) => [id, [...sessions.values()]]))
}
