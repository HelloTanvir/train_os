'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { requireUser } from '@/lib/auth/guards'
import { db } from '@/lib/db/client'
import { getActiveProgram } from '@/lib/db/programs'
import { getProgramProgress } from '@/lib/db/sessions'
import {
  cancelSession,
  deleteAllTraining,
  deleteSet,
  finishSession,
  recordSets,
  skipDay,
  startSession,
  WorkoutGoneError,
} from '@/lib/db/sessions-write'
import { correctSet, deleteWorkout } from '@/lib/db/past-workouts'
import { replacedLifts } from '@/lib/program/adjust'
import { autoregulate } from '@/lib/program/autoregulation'
import { DEFAULT_CONSTRAINTS } from '@/lib/program/defaults'
import { isWeekStarted, scheduleFor, trainingWeek } from '@/lib/program/schedule'
import type { BudgetedMuscle } from '@/lib/validation/domain'
import { BUDGETED_MUSCLES } from '@/lib/validation/domain'
import {
  sessionFeedbackSchema,
  sessionStartSchema,
  setCorrectionSchema,
  setLogBatchSchema,
  type SessionFeedbackInput,
  type SessionStartInput,
  type SetCorrection,
  type SetLogInput,
} from '@/lib/validation/session'
import { findJointPainSwap, swapPainfulLifts } from './joint-pain-swap'
import { getExtraSlot, type SessionSlotView } from './session-slots'

export interface SessionActionResult {
  error: string | null
}

const OK: SessionActionResult = { error: null }

export interface SetsActionResult extends SessionActionResult {
  /** The workout was cancelled or deleted, so there is no use in sending this again. */
  gone?: boolean
}

const GONE: SetsActionResult = { error: 'That workout was removed.', gone: true }

function refresh(): void {
  revalidatePath('/today')
  revalidatePath('/program')
  revalidatePath('/insights', 'layout')
}

/**
 * Resolves with another session's id when that one is already open, and with null when the workout
 * or its plan has been removed.
 */
export async function startSessionAction(
  input: SessionStartInput,
): Promise<{ sessionId: string | null }> {
  const user = await requireUser()
  const { programDayId, weekIndex, ...phone } = sessionStartSchema.parse(input)
  // startSession verifies the day belongs to this user and that the week is inside the
  // block, so the raw client arguments are never trusted past this line.
  try {
    return { sessionId: await startSession(user.id, programDayId, weekIndex, phone) }
  } catch (error) {
    if (error instanceof WorkoutGoneError) return { sessionId: null }
    throw error
  }
}

/**
 * The sync endpoint for logged sets.
 *
 * Called optimistically after the UI has already updated, and again by the offline queue
 * when the phone finds signal. Both paths go through the same idempotent write, so a set
 * that arrives twice lands once.
 */
export async function syncSetsAction(payload: {
  sessionId: string
  sets: SetLogInput[]
}): Promise<SetsActionResult> {
  const user = await requireUser()
  const parsed = setLogBatchSchema.safeParse(payload)
  if (!parsed.success) return { error: 'Those sets do not look right.' }

  try {
    await recordSets(user.id, parsed.data.sessionId, parsed.data.sets)
    return OK
  } catch (error) {
    if (error instanceof WorkoutGoneError) return GONE
    // The client keeps the queue and tries again; there is nothing useful to show mid-set.
    return { error: 'Could not save those sets yet.' }
  }
}

export async function deleteSetAction(
  sessionId: string,
  clientId: string,
): Promise<SetsActionResult> {
  const user = await requireUser()
  try {
    await deleteSet(user.id, sessionId, clientId)
    return OK
  } catch (error) {
    if (error instanceof WorkoutGoneError) return GONE
    throw error
  }
}

/** A lift added to a workout, with its history. Null when it is no lift of ours. */
export async function getExtraLiftAction(
  exerciseId: string,
  weekIndex: number,
): Promise<SessionSlotView | null> {
  const user = await requireUser()
  const program = await getActiveProgram(user.id)
  return getExtraSlot(
    user,
    z.string().min(1).parse(exerciseId),
    z.int().min(1).parse(weekIndex),
    program?.constraints ?? DEFAULT_CONSTRAINTS,
  )
}

/** Drops an open workout. One the server never heard of counts as dropped. */
export async function cancelSessionAction(sessionId: string): Promise<SessionActionResult> {
  const user = await requireUser()
  const cancelled = await cancelSession(user.id, z.string().min(1).parse(sessionId))
  refresh()
  return cancelled ? OK : { error: 'You already finished this workout on another device.' }
}

/** Changes one set of a finished workout, or deletes it when there are no numbers. */
export async function correctSetAction(
  sessionId: string,
  clientId: string,
  correction: SetCorrection | null,
): Promise<SessionActionResult> {
  const user = await requireUser()
  const parsed = setCorrectionSchema.nullable().safeParse(correction)
  if (!parsed.success) return { error: 'Those numbers are outside what Ledger takes.' }

  if (!(await correctSet(user.id, { sessionId, clientId }, parsed.data))) {
    return { error: 'That set is no longer here.' }
  }
  refresh()
  return OK
}

export async function deleteWorkoutAction(sessionId: string): Promise<void> {
  const user = await requireUser()
  await deleteWorkout(user.id, z.string().min(1).parse(sessionId))
  refresh()
  revalidatePath('/settings')
}

/** Deletes every plan and workout. The account, its settings and imported history stay. */
export async function startOverAction(): Promise<void> {
  const user = await requireUser()
  await deleteAllTraining(user.id)
  refresh()
  revalidatePath('/settings')
}

/**
 * Ends the session, records the four taps, and turns them into next week's volume.
 *
 * The adjustment is written against the *next* occurrence of this day, per muscle, because
 * that is what §7.9's output is. Joint pain is handled separately and first: volume holds
 * and the lifts that hurt are replaced with gentler ones where they exist, which is what the
 * verdict sheet told the user was about to happen.
 *
 * Safe to call again with the same answers, which is what happens when a reply is lost: the
 * feedback and adjustments are replaced, and findJointPainSwap leaves out lifts already swapped.
 */
export async function finishSessionAction(
  sessionId: string,
  feedback: SessionFeedbackInput,
  endedAt: Date = new Date(),
): Promise<SessionActionResult> {
  const user = await requireUser()

  const parsed = sessionFeedbackSchema.safeParse(feedback)
  if (!parsed.success) return { error: 'Answer all four before finishing.' }
  const ended = z.date().safeParse(endedAt)
  if (!ended.success) return { error: 'That finish time does not look right.' }

  const session = await db().session.findFirst({
    where: { id: sessionId, userId: user.id, status: { not: 'ABANDONED' } },
    select: {
      weekIndex: true,
      setLogs: { select: { programSlotId: true, exerciseId: true } },
      programDay: {
        select: {
          dayIndex: true,
          program: { select: { id: true, rootProgramId: true } },
          slots: {
            select: {
              id: true,
              role: true,
              exercise: { select: { id: true, primaryMuscle: true } },
            },
          },
        },
      },
    },
  })
  if (!session) return { error: 'It was removed on another device.' }

  const exerciseIds = session.programDay.slots.map((slot) => slot.exercise.id)
  const painfulIds = parsed.data.painfulExerciseIds ?? []
  // A lift done in place of a planned one can hurt too.
  const inSession = new Set([...exerciseIds, ...session.setLogs.map((set) => set.exerciseId)])
  if (!painfulIds.every((id) => inSession.has(id))) {
    return { error: 'That lift is not part of this session.' }
  }

  const verdict = autoregulate(parsed.data)

  const adjustments =
    verdict.volumeHeld || verdict.setDelta === 0
      ? []
      : trainedMuscles(session.programDay.slots).map((muscle) => ({
          muscle,
          setDelta: verdict.setDelta,
          reason: verdict.reasons.join(', ') || 'a clean session',
        }))

  // One transaction: the session, its feedback and what the feedback means for next week are
  // one fact, and a request dying between them left the block silently unadjusted.
  await finishSession(user.id, sessionId, parsed.data, adjustments, ended.data)

  if (verdict.volumeHeld) {
    const { dayIndex, program } = session.programDay
    const swap = await findJointPainSwap(user.id, {
      rootProgramId: program.rootProgramId ?? program.id,
      dayIndex,
      weekIndex: session.weekIndex,
      exerciseIds,
    })
    if (swap) {
      const replacedIds = replacedLifts(
        session.programDay.slots.map((slot) => ({
          plannedId: slot.exercise.id,
          performedIds: session.setLogs
            .filter((set) => set.programSlotId === slot.id)
            .map((set) => set.exerciseId),
        })),
      )
      await swapPainfulLifts(
        user.id,
        swap,
        parsed.data.painfulJoint ?? null,
        painfulIds,
        replacedIds,
      )
    }
  }

  refresh()
  return OK
}

/**
 * §7.11's "restart the week".
 *
 * What it actually does is drop the days still outstanding in the current week, so the
 * schedule rolls into the next one clean. That is what §7.11 describes — "puts the days back
 * in order rather than leaving you with three sessions crammed into two days" — and it is the
 * only version that does not lie about history.
 *
 * The sessions already completed are not touched. They record work the user did, and a
 * decision about what to do next is not a claim that the last few days did not happen; the
 * alternative would remove real sets from the e1RM chart and the personal bests.
 *
 * A week with nothing trained or dropped in it is refused: it is already clean, and dropping
 * it would skip a whole week of the block. That also makes a second tap harmless, because the
 * first one lands the user on exactly such a week.
 */
export async function restartWeekAction(): Promise<SessionActionResult> {
  const user = await requireUser()
  const program = await getActiveProgram(user.id)
  if (!program) return { error: 'There is no active block to restart.' }

  const progress = await getProgramProgress(user.id, program.rootProgramId)
  const schedule = scheduleFor(program, progress)
  const week = trainingWeek(schedule)
  if (!isWeekStarted(schedule, week)) {
    return { error: 'This week has not started yet, so it is already clean.' }
  }

  const settled = new Set(
    [...progress.completed, ...progress.skipped]
      .filter((entry) => entry.weekIndex === week)
      .map((entry) => entry.dayIndex),
  )

  const outstanding = program.days.filter((day) => !settled.has(day.dayIndex))
  if (outstanding.length === 0) return { error: 'This block is already finished.' }

  await db().skippedDay.createMany({
    data: outstanding.map((day) => ({ programDayId: day.id, weekIndex: week })),
    skipDuplicates: true,
  })

  refresh()
  return OK
}

export async function skipDayAction(
  programDayId: string,
  weekIndex: number,
): Promise<SessionActionResult> {
  const user = await requireUser()
  await skipDay(user.id, programDayId, weekIndex)
  refresh()
  return OK
}

function trainedMuscles(
  slots: readonly { role: string; exercise: { primaryMuscle: string } }[],
): BudgetedMuscle[] {
  const budgeted = new Set<string>(BUDGETED_MUSCLES)
  return [
    ...new Set(
      slots
        .filter((slot) => budgeted.has(slot.exercise.primaryMuscle))
        .map((slot) => slot.exercise.primaryMuscle as BudgetedMuscle),
    ),
  ]
}
