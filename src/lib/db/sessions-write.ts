import 'server-only'
import { isUniqueViolation } from './errors'
import type { SessionFeedbackInput, SessionStartInput, SetLogInput } from '@/lib/validation/session'
import type { Prisma } from '@/generated/prisma/client'
import type { BudgetedMuscle } from '@/lib/validation/domain'
import { db } from './client'
import { programLineage } from './sessions'

/**
 * The workout was cancelled or deleted, or its whole plan was. A phone that was out of signal at
 * the time may still be holding part of it, and sending that again will never work.
 */
export class WorkoutGoneError extends Error {}

/**
 * Opens a session, or hands back the one already open.
 *
 * A user with a session in progress who taps Start again wants to get back into it, not to
 * lose it — and the partial unique index would refuse the second one anyway. Racing tabs
 * land on the same row rather than on an error.
 *
 * The day is checked against the caller before anything is created. Without it, an
 * authenticated user could open a session on a stranger's ProgramDay by passing its id, log
 * a set into it, and have the feedback write VolumeAdjustment rows carrying the victim's
 * programId — changing what somebody else's app prescribes next week. Nothing else in the
 * stack refuses it: Prisma bypasses RLS and there is no constraint tying a session's user to
 * its day's owner.
 *
 * A phone names the session itself, because it may have started with no signal. The same start
 * sent twice finds its own row, and one that already ended is created COMPLETED: it is history by
 * the time it arrives, so it neither needs the one open place nor waits for it.
 *
 * A phone also keeps one id per planned day, so a workout started again after it was cancelled can
 * arrive under the cancelled one's id. The start time tells that from the old start sent late.
 */
export async function startSession(
  userId: string,
  programDayId: string,
  weekIndex: number,
  phone?: Pick<SessionStartInput, 'sessionId' | 'startedAt' | 'endedAt'>,
): Promise<string> {
  const day = await db().programDay.findFirst({
    where: { id: programDayId, program: { userId } },
    select: { program: { select: { weeks: true } } },
  })
  if (!day) throw new WorkoutGoneError('That day does not belong to you.')

  if (!Number.isInteger(weekIndex) || weekIndex < 1 || weekIndex > day.program.weeks) {
    throw new Error('That week is not part of this block.')
  }

  const findExisting = async (): Promise<string | undefined> => {
    const own = phone && (await findSession({ id: phone.sessionId, userId }))
    if (own) return own.id
    return phone?.endedAt ? undefined : (await findSession({ userId, status: 'IN_PROGRESS' }))?.id
  }

  if (phone) {
    const discarded = await db().session.findFirst({
      where: { id: phone.sessionId, userId, status: 'ABANDONED' },
      select: { id: true, endedAt: true },
    })
    if (discarded?.endedAt && phone.startedAt <= discarded.endedAt) {
      throw new WorkoutGoneError('That workout was removed.')
    }
    if (discarded) await db().session.deleteMany({ where: { id: discarded.id } })
  }

  const existing = await findExisting()
  if (existing) return existing

  // The phone's clock can be wrong, but nothing starts in the future.
  const startedAt = new Date(Math.min(phone?.startedAt.getTime() ?? Infinity, Date.now()))
  const ending = phone?.endedAt && {
    status: 'COMPLETED' as const,
    endedAt: endTime(startedAt, phone.endedAt),
  }

  try {
    const created = await db().session.create({
      data: {
        ...(phone && { id: phone.sessionId }),
        userId,
        programDayId,
        weekIndex,
        startedAt,
        ...(ending ?? { status: 'IN_PROGRESS' }),
      },
      select: { id: true },
    })
    return created.id
  } catch (error) {
    const winner = isUniqueViolation(error) ? await findExisting() : undefined
    if (!winner) throw error
    return winner
  }
}

function findSession(where: { id?: string; userId: string; status?: 'IN_PROGRESS' }) {
  return db().session.findFirst({ where, select: { id: true } })
}

/**
 * A phone reports when the workout ended, which may be long before it could say so. Its clock can
 * be wrong, so the time is kept between the start and now.
 */
function endTime(startedAt: Date, endedAt: Date): Date {
  return new Date(Math.max(startedAt.getTime(), Math.min(endedAt.getTime(), Date.now())))
}

/** Confirms the session is this user's, and still there, before anything is written into it. */
async function assertOwnedSession(userId: string, sessionId: string): Promise<void> {
  const session = await db().session.findFirst({
    where: { id: sessionId, userId, status: { not: 'ABANDONED' } },
    select: { id: true },
  })
  if (!session) throw new WorkoutGoneError('That session does not belong to you.')
}

/**
 * Writes a batch of sets, idempotently.
 *
 * Upsert rather than insert, because the same clientId arriving twice means one of two
 * things: an offline queue replaying, or the user correcting a typo. Both should end with
 * the row holding the latest values, and neither should produce a second row.
 */
export async function recordSets(
  userId: string,
  sessionId: string,
  sets: readonly SetLogInput[],
): Promise<number> {
  await assertOwnedSession(userId, sessionId)

  const writes = sets.map((set) =>
    db().setLog.upsert({
      where: { sessionId_clientId: { sessionId, clientId: set.clientId } },
      create: {
        sessionId,
        clientId: set.clientId,
        exerciseId: set.exerciseId,
        programSlotId: set.programSlotId,
        setNumber: set.setNumber,
        weight: set.weight,
        reps: set.reps,
        rir: set.rir,
        isWarmup: set.isWarmup,
        isDropSet: set.isDropSet ?? false,
        completedAt: set.completedAt,
      },
      update: {
        // Undone, swapped for another lift and ticked again, a set keeps its clientId.
        exerciseId: set.exerciseId,
        setNumber: set.setNumber,
        weight: set.weight,
        reps: set.reps,
        rir: set.rir,
        isWarmup: set.isWarmup,
        isDropSet: set.isDropSet ?? false,
        completedAt: set.completedAt,
      },
    }),
  )

  await db().$transaction(writes)
  return writes.length
}

/**
 * Takes a set off the server, and touches the session so other devices hear about it.
 *
 * Realtime cannot deliver the deletion itself: with RLS on, a deleted row arrives as nothing but
 * its primary key, so a subscription filtered by session never matches it. The session row is
 * already published and readable by its owner, so rewriting its status, unchanged, is the signal.
 */
export async function deleteSet(
  userId: string,
  sessionId: string,
  clientId: string,
): Promise<void> {
  await assertOwnedSession(userId, sessionId)
  await db().$transaction(async (tx) => {
    const { count } = await tx.setLog.deleteMany({ where: { sessionId, clientId } })
    if (count === 0) return
    await tx.session.updateMany({
      where: { id: sessionId, status: 'IN_PROGRESS' },
      data: { status: 'IN_PROGRESS' },
    })
  })
}

/** What one session's feedback changes for one muscle, at the day's next occurrence. */
export interface AdjustmentWrite {
  muscle: BudgetedMuscle
  setDelta: number
  reason: string
}

/**
 * Closes the session and records the feedback and its adjustments in one transaction.
 *
 * All three together, because they are one fact. The adjustment used to be written in a
 * separate round trip afterwards, so a request that died in between — a deploy, an exhausted
 * pool, a serverless timeout — left a COMPLETED session with feedback stored and next week
 * unchanged, and nothing to indicate the adjustment had been lost rather than computed as
 * zero.
 *
 * The new adjustments replace whatever the same day and week already had, anywhere in the
 * block's lineage. Finishing again with joint pain writes none, and leaving the earlier ones
 * standing would add sets to a day the user has just said hurts.
 */
export async function finishSession(
  userId: string,
  sessionId: string,
  feedback: SessionFeedbackInput,
  adjustments: readonly AdjustmentWrite[] = [],
  endedAt: Date = new Date(),
): Promise<void> {
  const session = await db().session.findFirst({
    where: { id: sessionId, userId, status: { not: 'ABANDONED' } },
    select: {
      startedAt: true,
      programDayId: true,
      weekIndex: true,
      programDay: {
        select: { dayIndex: true, program: { select: { id: true, rootProgramId: true } } },
      },
    },
  })
  if (!session) throw new Error('That session does not belong to you.')

  const { dayIndex, program } = session.programDay
  const nextWeek = session.weekIndex + 1

  // Written out so that finishing again without pain clears the joint: an update skips a
  // missing field rather than nulling it.
  const { painfulExerciseIds = [], ...scores } = feedback
  const answers = { ...scores, painfulJoint: feedback.painfulJoint ?? null }

  await db().$transaction(async (tx) => {
    await tx.session.update({
      where: { id: sessionId },
      data: { status: 'COMPLETED', endedAt: endTime(session.startedAt, endedAt) },
    })

    const saved = await tx.sessionFeedback.upsert({
      where: { sessionId },
      create: { sessionId, ...answers },
      update: answers,
      select: { id: true },
    })

    // Rows still named are left alone, or sending the same finish again would bring back a lift
    // the user has cleared since.
    await tx.painfulLift.deleteMany({
      where: { sessionFeedbackId: saved.id, exerciseId: { notIn: painfulExerciseIds } },
    })
    await tx.painfulLift.createMany({
      skipDuplicates: true,
      data: [...new Set(painfulExerciseIds)].map((exerciseId) => ({
        sessionFeedbackId: saved.id,
        exerciseId,
      })),
    })

    await tx.volumeAdjustment.deleteMany({
      where: {
        weekIndex: nextWeek,
        programDay: {
          dayIndex,
          program: programLineage(userId, program.rootProgramId ?? program.id),
        },
      },
    })

    await tx.volumeAdjustment.createMany({
      data: adjustments.map((adjustment) => ({
        ...adjustment,
        programId: program.id,
        programDayId: session.programDayId,
        weekIndex: nextWeek,
        sessionFeedbackId: saved.id,
      })),
    })
  })
}

/**
 * Drops a workout that is still open. Returns false when it has been finished since, which is not
 * the user's to lose by tapping Cancel on another device.
 */
export async function cancelSession(userId: string, sessionId: string): Promise<boolean> {
  return db().$transaction(async (tx) => {
    if (await discardSession(tx, { id: sessionId, userId, status: 'IN_PROGRESS' })) return true
    return (await tx.session.count({ where: { id: sessionId, userId, status: 'COMPLETED' } })) === 0
  })
}

/**
 * Empties a session and leaves its row behind as ABANDONED, which nothing reads as training.
 *
 * The row stays because a phone may still be holding the start, a set or the finish. Without it
 * the late start would create the workout again.
 */
export async function discardSession(
  tx: Prisma.TransactionClient,
  where: { id: string; userId: string; status: 'IN_PROGRESS' | 'COMPLETED' },
): Promise<boolean> {
  const { count } = await tx.session.updateMany({
    where,
    data: { status: 'ABANDONED', endedAt: new Date() },
  })
  if (count === 0) return false
  await tx.setLog.deleteMany({ where: { sessionId: where.id } })
  await tx.sessionFeedback.deleteMany({ where: { sessionId: where.id } })
  return true
}

/**
 * Deletes every plan the user has had, and with them every workout, set, answer, dropped day and
 * lift that hurt: all of it hangs off a program. The account and imported history do not.
 */
export async function deleteAllTraining(userId: string): Promise<void> {
  await db().program.deleteMany({ where: { userId } })
}

/**
 * Drops a missed day. Recorded so the next-day derivation stops offering it.
 *
 * Scoped by user, and not incidentally: a server action is reachable by anyone who can
 * construct the request, so without this check an authenticated user could drop days out of
 * a stranger's program by passing its ids. Prisma bypasses RLS, so nothing else would have
 * stopped it.
 */
export async function skipDay(
  userId: string,
  programDayId: string,
  weekIndex: number,
): Promise<void> {
  const day = await db().programDay.findFirst({
    where: { id: programDayId, program: { userId } },
    select: { id: true },
  })
  if (!day) throw new Error('That day does not belong to you.')

  await db().skippedDay.upsert({
    where: { programDayId_weekIndex: { programDayId, weekIndex } },
    create: { programDayId, weekIndex },
    update: {},
  })
}
