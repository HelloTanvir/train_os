import 'server-only'
import { hasMovedPast, type DayOccurrence } from '@/lib/program/schedule'
import type { SetCorrection } from '@/lib/validation/session'
import { db } from './client'
import { getProgramProgress, programLineage } from './sessions'
import { discardSession } from './sessions-write'

export interface PastWorkoutSummary {
  id: string
  dayName: string
  startedAt: Date
  sets: number
  lifts: number
}

/** Finished workouts, newest first. */
export async function listWorkouts(userId: string, take: number): Promise<PastWorkoutSummary[]> {
  const rows = await db().session.findMany({
    where: { userId, status: 'COMPLETED' },
    orderBy: { startedAt: 'desc' },
    take,
    select: {
      id: true,
      startedAt: true,
      programDay: { select: { name: true } },
      setLogs: { where: { isWarmup: false, isDropSet: false }, select: { exerciseId: true } },
    },
  })
  return rows.map(({ id, startedAt, programDay, setLogs }) => ({
    id,
    startedAt,
    dayName: programDay.name,
    sets: setLogs.length,
    lifts: new Set(setLogs.map((set) => set.exerciseId)).size,
  }))
}

export async function countWorkouts(userId: string): Promise<number> {
  return db().session.count({ where: { userId, status: 'COMPLETED' } })
}

const WORKOUT_SELECT = {
  id: true,
  startedAt: true,
  endedAt: true,
  weekIndex: true,
  programDayId: true,
  programDay: {
    select: {
      name: true,
      dayIndex: true,
      program: { select: { id: true, rootProgramId: true, status: true } },
    },
  },
  feedback: { select: { id: true, _count: { select: { painfulLifts: true } } } },
} as const

function findWorkout(userId: string, id: string) {
  return db().session.findFirst({
    where: { id, userId, status: 'COMPLETED' },
    select: WORKOUT_SELECT,
  })
}

/** What else the block has in it, without this workout. */
async function progressWithout(
  userId: string,
  rootProgramId: string,
  { dayIndex, weekIndex }: DayOccurrence,
) {
  const { completed, skipped } = await getProgramProgress(userId, rootProgramId)
  const own = completed.findIndex(
    (entry) => entry.dayIndex === dayIndex && entry.weekIndex === weekIndex,
  )
  return { completed: completed.filter((_, index) => index !== own), skipped }
}

export interface PastWorkout {
  id: string
  dayName: string
  weekIndex: number
  startedAt: Date
  endedAt: Date | null
  /** In the order they were done. A lift done twice in the day is listed once. */
  lifts: {
    exerciseId: string
    name: string
    sets: { clientId: string; weight: number; reps: number; rir: number; isDropSet: boolean }[]
  }[]
  /** Whether deleting it puts its day back on Today. */
  comesBack: boolean
  /** Whether it is why Ledger avoids a lift. */
  namesPainfulLift: boolean
}

export async function getWorkout(userId: string, id: string): Promise<PastWorkout | null> {
  const session = await findWorkout(userId, id)
  if (!session) return null

  const { dayIndex, name, program } = session.programDay
  const place = { dayIndex, weekIndex: session.weekIndex }
  const [sets, others] = await Promise.all([
    db().setLog.findMany({
      where: { sessionId: id, isWarmup: false },
      orderBy: [{ completedAt: 'asc' }, { setNumber: 'asc' }],
      select: {
        clientId: true,
        exerciseId: true,
        weight: true,
        reps: true,
        rir: true,
        isDropSet: true,
        exercise: { select: { name: true } },
      },
    }),
    progressWithout(userId, program.rootProgramId ?? program.id, place),
  ])

  const lifts = new Map<string, PastWorkout['lifts'][number]>()
  for (const { exerciseId, exercise, ...set } of sets) {
    const lift = lifts.get(exerciseId) ?? { exerciseId, name: exercise.name, sets: [] }
    lift.sets.push(set)
    lifts.set(exerciseId, lift)
  }

  return {
    id,
    dayName: name,
    weekIndex: session.weekIndex,
    startedAt: session.startedAt,
    endedAt: session.endedAt,
    lifts: [...lifts.values()],
    comesBack:
      program.status === 'ACTIVE' &&
      !includes(others.completed, place) &&
      !hasMovedPast(place, others),
    namesPainfulLift: (session.feedback?._count.painfulLifts ?? 0) > 0,
  }
}

/** Corrects a set of a finished workout, or deletes it. False when there is no such set. */
export async function correctSet(
  userId: string,
  { sessionId, clientId }: { sessionId: string; clientId: string },
  correction: SetCorrection | null,
): Promise<boolean> {
  const where = { sessionId, clientId, session: { userId, status: 'COMPLETED' as const } }
  const { count } = correction
    ? await db().setLog.updateMany({ where, data: correction })
    : await db().setLog.deleteMany({ where })
  return count > 0
}

/**
 * Deletes a finished workout and what followed from it.
 *
 * Its set changes go with it unless the workout they were for has been done: by then they are why
 * that one asked for the sets it did. A plan already rebuilt around a painful lift stays, because
 * plans are frozen.
 */
export async function deleteWorkout(userId: string, id: string): Promise<void> {
  const session = await findWorkout(userId, id)
  if (!session) return

  const { programDayId, weekIndex, feedback, programDay } = session
  const { dayIndex, program } = programDay
  const rootProgramId = program.rootProgramId ?? program.id
  const place = { dayIndex, weekIndex }
  const others = await progressWithout(userId, rootProgramId, place)
  const isBehind = !includes(others.completed, place) && hasMovedPast(place, others)
  const changesAreUsed = includes(others.completed, { dayIndex, weekIndex: weekIndex + 1 })

  await db().$transaction(async (tx) => {
    if (feedback && !changesAreUsed) {
      await tx.volumeAdjustment.deleteMany({
        where: {
          sessionFeedbackId: feedback.id,
          programDay: { program: programLineage(userId, rootProgramId) },
        },
      })
    }
    const discarded = await discardSession(tx, { id, userId, status: 'COMPLETED' })
    if (!discarded || !isBehind) return
    await tx.skippedDay.upsert({
      where: { programDayId_weekIndex: { programDayId, weekIndex } },
      create: { programDayId, weekIndex },
      update: {},
    })
  })
}

function includes(places: readonly DayOccurrence[], { dayIndex, weekIndex }: DayOccurrence) {
  return places.some((place) => place.dayIndex === dayIndex && place.weekIndex === weekIndex)
}
