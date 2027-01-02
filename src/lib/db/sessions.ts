import 'server-only'
import { z } from 'zod'
import { mayHaveHurt, replacedLifts } from '@/lib/program/adjust'
import { effectiveDay } from '@/lib/program/effective'
import { longestBreak } from '@/lib/program/missed'
import { DELOAD_WEEKS, type PainLink } from '@/lib/program/progression'
import type { DayOccurrence } from '@/lib/program/schedule'
import { EXTRA_LIFT_SETS } from '@/lib/session/extra-lifts'
import type { BudgetedMuscle } from '@/lib/validation/domain'
import { db } from './client'
import { E1RM_SQL } from './e1rm-sql'
import { JOINT_LOAD_SELECT } from './programs'

const previousSetRowSchema = z.object({
  sessionId: z.string(),
  startedAt: z.date(),
  exerciseId: z.string(),
  setNumber: z.number().int(),
  weight: z.number(),
  reps: z.number().int(),
  rir: z.number().int(),
})

export interface PreviousSet {
  setNumber: number
  weight: number
  reps: number
  rir: number
}

/** Last session's sets for one exercise, and the facts of that session they are judged by. */
export interface PreviousPerformance {
  sets: PreviousSet[]
  /** How many sets that session asked for, after autoregulation. */
  prescribedSets: number
  /** The longest stretch without any finished workout since that session, in days. */
  daysAway: number
  /** How the lift is tied to joint pain the last time it came up, deload included. */
  pain: PainLink | null
}

/**
 * What the user did last time, per exercise: the ghost values in the log, and what the next
 * load is worked out from.
 *
 * A deload is passed over while there is a normal week to go on. It is half the volume at low
 * effort on purpose, so reading it as last time would lose whatever the week before it earned.
 *
 * DISTINCT ON finds each exercise's session and returns its working sets in one round trip.
 * Fetching "the last few hundred rows" and grouping in memory would be simpler and would
 * silently truncate for anyone with a long history.
 */
export async function getPreviousPerformance(
  userId: string,
  exerciseIds: readonly string[],
): Promise<Map<string, PreviousPerformance>> {
  if (exerciseIds.length === 0) return new Map()

  const rows = await db().$queryRaw`
    WITH latest AS (
      SELECT DISTINCT ON (l."exerciseId") l."exerciseId", l."sessionId"
      FROM "SetLog" l
      JOIN "Session" s ON s."id" = l."sessionId"
      WHERE s."userId" = ${userId}
        AND s."status" = 'COMPLETED'
        AND l."exerciseId" = ANY(${[...exerciseIds]}::text[])
        AND l."isWarmup" = false
        AND l."isDropSet" = false
      ORDER BY
        l."exerciseId",
        (s."weekIndex" = ANY(${DELOAD_WEEKS}::int[])),
        l."completedAt" DESC
    )
    SELECT l."sessionId", s."startedAt", l."exerciseId", l."setNumber", l."weight", l."reps", l."rir"
    FROM "SetLog" l
    JOIN "Session" s ON s."id" = l."sessionId"
    JOIN latest ON latest."sessionId" = l."sessionId" AND latest."exerciseId" = l."exerciseId"
    WHERE l."isWarmup" = false AND l."isDropSet" = false
    ORDER BY l."exerciseId", l."setNumber"
  `

  const parsed = z.array(previousSetRowSchema).parse(rows)
  const [prescribed, painLinks, trained] = await Promise.all([
    getPrescribedSets(userId, [...new Set(parsed.map((row) => row.sessionId))]),
    getPainLinks(userId, exerciseIds),
    db().session.findMany({
      where: { userId, status: 'COMPLETED' },
      select: { startedAt: true },
    }),
  ])
  const now = new Date()
  const daysAwaySince = (from: Date) =>
    longestBreak(
      trained.map((session) => session.startedAt).filter((date) => date >= from),
      now,
    )
  const byExercise = new Map<string, PreviousPerformance>()

  for (const { sessionId, startedAt, exerciseId, ...set } of parsed) {
    const performance = byExercise.get(exerciseId) ?? {
      sets: [],
      prescribedSets: prescribed.get(sessionId)?.get(exerciseId) ?? 0,
      daysAway: daysAwaySince(startedAt),
      pain: painLinks.get(exerciseId) ?? null,
    }
    performance.sets.push(set)
    byExercise.set(exerciseId, performance)
  }

  return byExercise
}

/**
 * Lifts tied to joint pain in or since the last session they were trained in.
 *
 * Asked separately from the sets, because pain counts where the sets do not: in a deload, and
 * in a session where the lift was skipped because it hurt.
 *
 * When the user was not sure which lift hurt, every lift of that session that loads the joint is
 * a possible cause. As in the swap, a planned lift replaced for the day is not one.
 */
async function getPainLinks(
  userId: string,
  exerciseIds: readonly string[],
): Promise<Map<string, PainLink>> {
  const reports = await db().session.findMany({
    where: { userId, status: 'COMPLETED', feedback: { jointPain: 2 } },
    select: {
      startedAt: true,
      setLogs: { select: { programSlotId: true, exerciseId: true } },
      programDay: { select: { slots: { select: { id: true, exerciseId: true } } } },
      feedback: { select: { painfulJoint: true, painfulLifts: { select: { exerciseId: true } } } },
    },
  })
  if (reports.length === 0) return new Map()

  const [lastTrained, lifts] = await Promise.all([
    getLastTrained(userId, exerciseIds),
    db().exercise.findMany({
      where: { id: { in: [...exerciseIds] } },
      select: { id: true, ...JOINT_LOAD_SELECT },
    }),
  ])

  const links = new Map<string, PainLink>()
  for (const { startedAt, setLogs, programDay, feedback } of reports) {
    const named = feedback?.painfulLifts.map((lift) => lift.exerciseId) ?? []
    const replaced = replacedLifts(
      programDay.slots.map((slot) => ({
        plannedId: slot.exerciseId,
        performedIds: setLogs
          .filter((set) => set.programSlotId === slot.id)
          .map((set) => set.exerciseId),
      })),
    )
    const inSession = new Set([
      ...programDay.slots.map((slot) => slot.exerciseId).filter((id) => !replaced.includes(id)),
      ...setLogs.map((set) => set.exerciseId),
    ])

    for (const lift of lifts) {
      const lastAt = lastTrained.get(lift.id)
      if (!lastAt || startedAt < lastAt) continue

      if (named.includes(lift.id)) links.set(lift.id, 'NAMED')
      else if (
        named.length === 0 &&
        inSession.has(lift.id) &&
        mayHaveHurt(lift, feedback?.painfulJoint ?? null) &&
        !links.has(lift.id)
      ) {
        links.set(lift.id, 'POSSIBLE')
      }
    }
  }
  return links
}

/** When the last session with a working set of each lift started. */
async function getLastTrained(
  userId: string,
  exerciseIds: readonly string[],
): Promise<Map<string, Date>> {
  const rows = await db().$queryRaw`
    SELECT l."exerciseId", MAX(s."startedAt") AS "lastAt"
    FROM "SetLog" l
    JOIN "Session" s ON s."id" = l."sessionId"
    WHERE s."userId" = ${userId}
      AND s."status" = 'COMPLETED'
      AND l."exerciseId" = ANY(${[...exerciseIds]}::text[])
      AND l."isWarmup" = false
    GROUP BY l."exerciseId"
  `
  const parsed = z.array(z.object({ exerciseId: z.string(), lastAt: z.date() })).parse(rows)
  return new Map(parsed.map((row) => [row.exerciseId, row.lastAt]))
}

/**
 * How many sets each session asked for, per exercise. A lift that stood in for a planned one for
 * the day was asked for the same sets, or one good set of it would look like the whole job.
 */
async function getPrescribedSets(
  userId: string,
  sessionIds: readonly string[],
): Promise<Map<string, Map<string, number>>> {
  const sessions = await db().session.findMany({
    where: { userId, id: { in: [...sessionIds] } },
    select: {
      id: true,
      weekIndex: true,
      setLogs: { select: { programSlotId: true, exerciseId: true } },
      programDay: {
        select: {
          dayIndex: true,
          program: { select: { id: true, rootProgramId: true } },
          slots: {
            select: {
              id: true,
              order: true,
              role: true,
              targetSets: true,
              exercise: { select: { id: true, primaryMuscle: true } },
            },
          },
        },
      },
    },
  })

  const entries = await Promise.all(
    sessions.map(async ({ id, weekIndex, setLogs, programDay }) => {
      const { dayIndex, program } = programDay
      const adjustments = await getVolumeAdjustments(userId, program.rootProgramId ?? program.id, {
        dayIndex,
        weekIndex,
      })

      const sets = new Map<string, number>()
      for (const slot of effectiveDay(programDay, weekIndex, adjustments).slots) {
        const performed = setLogs.filter((set) => set.programSlotId === slot.id)
        for (const lift of new Set([slot.exercise.id, ...performed.map((set) => set.exerciseId)])) {
          sets.set(lift, (sets.get(lift) ?? 0) + slot.effectiveSets)
        }
      }
      // An added lift asked for the usual few, or one good set of it would earn more weight.
      for (const { programSlotId, exerciseId } of setLogs) {
        if (programSlotId === null && !sets.has(exerciseId)) sets.set(exerciseId, EXTRA_LIFT_SETS)
      }
      return [id, sets] as const
    }),
  )
  return new Map(entries)
}

export const bestSetRowSchema = z.object({
  exerciseId: z.string(),
  weight: z.number(),
  reps: z.number().int(),
  rir: z.number().int(),
})

export interface BestSet {
  weight: number
  reps: number
  rir: number
}

/**
 * The best single set ever logged for each exercise, which is what a personal record is
 * measured against. Comparing against last session instead would call a set a record on the
 * way back up from a deload.
 *
 * Reps break the tie. Every set of an unloaded exercise — hanging leg raises, unweighted
 * dips — scores zero on Epley, so without the tie-break Postgres returned whichever row it
 * happened to reach first: a lifter who managed twenty reps in week one and eight in week two
 * could have the eight-rep set recorded as their best, and then be shown a personal record
 * for nine. `compareSetStrength` already ranks unloaded sets on effective reps; this is the
 * same rule, in the same order, on the database side.
 *
 * Imported sets count, or the first weeks would call weights the user passed long ago records.
 *
 * With `before`, only workouts that started earlier count.
 */
export async function getPersonalBests(
  userId: string,
  exerciseIds: readonly string[],
  before: Date | null = null,
): Promise<Map<string, BestSet>> {
  if (exerciseIds.length === 0) return new Map()

  const rows = await db().$queryRawUnsafe(
    `
    SELECT DISTINCT ON (l."exerciseId") l."exerciseId", l."weight", l."reps", l."rir"
    FROM (
      SELECT logged."exerciseId", logged."weight", logged."reps", logged."rir"
      FROM "SetLog" logged
      JOIN "Session" s ON s."id" = logged."sessionId"
      WHERE s."userId" = $1
        AND s."status" = 'COMPLETED'
        AND logged."exerciseId" = ANY($2::text[])
        AND logged."isWarmup" = false
        AND logged."isDropSet" = false
        AND ($3::timestamp IS NULL OR s."startedAt" < $3)
      UNION ALL
      SELECT i."exerciseId", i."weight", i."reps", COALESCE(i."rir", 0)
      FROM "ImportedSet" i
      JOIN "ImportedWorkout" w ON w."id" = i."workoutId"
      WHERE w."userId" = $1
        AND i."exerciseId" = ANY($2::text[])
        AND i."isWarmup" = false
        AND i."isDropSet" = false
        AND ($3::timestamp IS NULL OR w."startedAt" < $3)
    ) l
    ORDER BY l."exerciseId", ${E1RM_SQL} DESC, (l."reps" + l."rir") DESC
  `,
    userId,
    [...exerciseIds],
    before,
  )

  const parsed = z.array(bestSetRowSchema).parse(rows)
  return new Map(
    parsed.map((row) => [row.exerciseId, { weight: row.weight, reps: row.reps, rir: row.rir }]),
  )
}

export async function findInProgressSession(userId: string): Promise<{ id: string } | null> {
  return db().session.findFirst({
    where: { userId, status: 'IN_PROGRESS' },
    select: { id: true },
  })
}

export async function getLastSession(
  userId: string,
): Promise<{ id: string; startedAt: Date } | null> {
  return db().session.findFirst({
    where: { userId, status: 'COMPLETED' },
    orderBy: { startedAt: 'desc' },
    select: { id: true, startedAt: true },
  })
}

/** Every program in one block's lineage, scoped to its owner. */
export function programLineage(userId: string, rootProgramId: string) {
  return { OR: [{ id: rootProgramId }, { rootProgramId }], userId }
}

/**
 * What has already been done in this block, keyed by the day's position in the week.
 *
 * Two things make the position the right key rather than the ProgramDay id. A mid-block
 * change writes a new frozen program, which gives every day a new id — so id-keyed progress
 * would be forgotten the moment a user swapped an accessory or reported joint pain, and the
 * app would walk them back through sessions they had finished days earlier. And the lineage
 * is queried as a whole for the same reason: the sessions live on the old program's days.
 */
export async function getProgramProgress(
  userId: string,
  rootProgramId: string,
): Promise<{
  completed: { dayIndex: number; weekIndex: number }[]
  skipped: { dayIndex: number; weekIndex: number }[]
}> {
  const lineage = programLineage(userId, rootProgramId)

  const [completed, skipped] = await Promise.all([
    db().session.findMany({
      where: { userId, status: 'COMPLETED', programDay: { program: lineage } },
      select: { weekIndex: true, programDay: { select: { dayIndex: true } } },
    }),
    db().skippedDay.findMany({
      where: { programDay: { program: lineage } },
      select: { weekIndex: true, programDay: { select: { dayIndex: true } } },
    }),
  ])

  return {
    completed: completed.map((row) => ({
      dayIndex: row.programDay.dayIndex,
      weekIndex: row.weekIndex,
    })),
    skipped: skipped.map((row) => ({
      dayIndex: row.programDay.dayIndex,
      weekIndex: row.weekIndex,
    })),
  }
}

/**
 * The autoregulation deltas for one day in one week.
 *
 * Read at render time rather than baked into the plan, because the plan is frozen: the
 * adjustment is a second fact about the same day, and keeping the two apart is what lets the
 * interface say "3 sets, was 2" instead of silently showing a different number from the one
 * the block was built with.
 *
 * Exactly that week, not every week from then on. A feedback delta applies to the next
 * occurrence, and each session produces a fresh one, so the plan is the baseline every time.
 * Letting deltas stand would compound: a run of easy sessions would ratchet volume up two
 * sets a week with nothing pulling it back, which is how a program stops being recoverable.
 *
 * Keyed by the day's position across the lineage, for the reason getProgramProgress is: a
 * mid-block swap gives every day a new id, and an id-keyed read forgot every set change the
 * user had already earned. Oldest first, so the newest row wins if a muscle has two.
 */
export async function getVolumeAdjustments(
  userId: string,
  rootProgramId: string,
  { dayIndex, weekIndex }: DayOccurrence,
): Promise<Map<BudgetedMuscle, number>> {
  const rows = await db().volumeAdjustment.findMany({
    where: {
      weekIndex,
      programDay: { dayIndex, program: programLineage(userId, rootProgramId) },
    },
    orderBy: { createdAt: 'asc' },
    select: { muscle: true, setDelta: true },
  })

  return new Map(rows.map((row) => [row.muscle as BudgetedMuscle, row.setDelta]))
}
