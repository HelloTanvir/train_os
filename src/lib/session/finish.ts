import 'server-only'
import { db } from '@/lib/db/client'
import { getVolumeAdjustments } from '@/lib/db/sessions'
import { finishSession } from '@/lib/db/sessions-write'
import { replacedLifts } from '@/lib/program/adjust'
import { autoregulate, workDone } from '@/lib/program/autoregulation'
import { effectiveDay } from '@/lib/program/effective'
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
      setLogs: { select: { programSlotId: true, exerciseId: true, isDropSet: true } },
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
  if (!session) return 'It was removed on another device.'

  const exerciseIds = session.programDay.slots.map((slot) => slot.exercise.id)
  const painfulIds = feedback.painfulExerciseIds ?? []
  // A lift done in place of a planned one can hurt too.
  const inSession = new Set([...exerciseIds, ...session.setLogs.map((set) => set.exerciseId)])
  if (!painfulIds.every((id) => inSession.has(id))) {
    return 'That lift is not part of this session.'
  }

  const { dayIndex, program } = session.programDay
  const position = { dayIndex, weekIndex: session.weekIndex }
  const rootProgramId = program.rootProgramId ?? program.id
  const earned = await getVolumeAdjustments(userId, rootProgramId, position)
  const { isComplete, muscles } = workDone(
    effectiveDay(session.programDay, session.weekIndex, earned).slots.map((slot) => ({
      muscle: slot.exercise.primaryMuscle,
      askedSets: slot.effectiveSets,
      doneSets: session.setLogs.filter((set) => set.programSlotId === slot.id && !set.isDropSet)
        .length,
    })),
  )
  const verdict = autoregulate(feedback, isComplete)

  const adjustments =
    verdict.volumeHeld || verdict.setDelta === 0
      ? []
      : muscles.map((muscle) => ({
          muscle,
          setDelta: verdict.setDelta,
          reason: verdict.reasons.join(', '),
        }))

  // One transaction: the session, its feedback and what the feedback means for next week are
  // one fact, and a request dying between them left the block silently unadjusted.
  await finishSession(userId, sessionId, feedback, adjustments, endedAt)

  if (verdict.volumeHeld) {
    const swap = await findJointPainSwap(userId, {
      rootProgramId,
      ...position,
      // One done in place of a planned one may have been kept for the rest of the plan.
      exerciseIds: [...inSession],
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
