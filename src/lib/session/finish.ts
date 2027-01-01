import 'server-only'
import { db } from '@/lib/db/client'
import { finishSession } from '@/lib/db/sessions-write'
import { replacedLifts } from '@/lib/program/adjust'
import { autoregulate } from '@/lib/program/autoregulation'
import { BUDGETED_MUSCLES, type BudgetedMuscle } from '@/lib/validation/domain'
import type { SessionFeedbackInput } from '@/lib/validation/session'
import { findJointPainSwap, swapPainfulLifts } from './joint-pain-swap'

/**
 * Ends the session, records the four taps, and turns them into next week's volume.
 *
 * The adjustment is written against the *next* occurrence of this day, per muscle, because
 * that is what autoregulation outputs. Joint pain is handled separately and first: volume holds
 * and the lifts that hurt are replaced with gentler ones where they exist, which is what the
 * verdict sheet told the user was about to happen.
 *
 * Safe to call again with the same answers, which is what happens when a reply is lost: the
 * feedback and adjustments are replaced, and findJointPainSwap leaves out lifts already swapped.
 *
 * Returns what to tell the user when it cannot be finished, and null when it was.
 */
export async function finishWorkout(
  userId: string,
  sessionId: string,
  feedback: SessionFeedbackInput,
  endedAt: Date,
): Promise<string | null> {
  const session = await db().session.findFirst({
    where: { id: sessionId, userId, status: { not: 'ABANDONED' } },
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
  if (!session) return 'It was removed on another device.'

  const exerciseIds = session.programDay.slots.map((slot) => slot.exercise.id)
  const painfulIds = feedback.painfulExerciseIds ?? []
  // A lift done in place of a planned one can hurt too.
  const inSession = new Set([...exerciseIds, ...session.setLogs.map((set) => set.exerciseId)])
  if (!painfulIds.every((id) => inSession.has(id))) {
    return 'That lift is not part of this session.'
  }

  const verdict = autoregulate(feedback)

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
  await finishSession(userId, sessionId, feedback, adjustments, endedAt)

  if (verdict.volumeHeld) {
    const { dayIndex, program } = session.programDay
    const swap = await findJointPainSwap(userId, {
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
      await swapPainfulLifts(userId, swap, feedback.painfulJoint ?? null, painfulIds, replacedIds)
    }
  }

  return null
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
