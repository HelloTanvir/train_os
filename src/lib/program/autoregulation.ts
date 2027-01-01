import { BUDGETED_MUSCLES, type BudgetedMuscle, type Joint } from '@/lib/validation/domain'
import type { LiftSwapOutcome } from './adjust'

/** Each answer is 0, 1 or 2 — the three taps the feedback sheet offers. */
export interface SessionFeedbackScores {
  /** 0 low, 1 moderate, 2 insane. */
  pump: number
  /** 0 never got sore, 1 healed a while back, 2 still sore today. */
  soreness: number
  /** 0 none, 1 a little, 2 real pain. */
  jointPain: number
  /** 0 easy, 1 about right, 2 too much. */
  workload: number
}

export const MAX_SET_DELTA = 2

/**
 * How long a lift the user said hurt is kept out of new plans. A product choice, a little over
 * four blocks, and not a recovery time: nothing here knows whether a joint has healed.
 */
export const PAINFUL_LIFT_WEEKS = 26

export interface AutoregulationVerdict {
  /** Sets to add or remove from the muscles trained that day, at their next occurrence. */
  setDelta: number
  /** Joint pain holds volume where it is, whatever else the answers say. */
  volumeHeld: boolean
  /** Joint pain also swaps the lifts that hurt for gentler ones. */
  swapLifts: boolean
  /** What drove the number, in the user's words. */
  reasons: string[]
}

/** One planned lift as a finished workout left it. */
export interface WorkedSlot {
  muscle: string
  askedSets: number
  doneSets: number
}

/** What a workout covered, which decides what its answers may change. */
export function workDone(slots: readonly WorkedSlot[]): {
  /** Whether every set asked for was done. */
  isComplete: boolean
  muscles: BudgetedMuscle[]
} {
  const trained = new Set(slots.filter((slot) => slot.doneSets > 0).map((slot) => slot.muscle))
  return {
    isComplete: slots.every((slot) => slot.doneSets >= slot.askedSets),
    muscles: BUDGETED_MUSCLES.filter((muscle) => trained.has(muscle)),
  }
}

/**
 * Turns four taps into a set-count change for the muscles trained that day.
 *
 * Joint pain overrides everything. Not "counts for more" — overrides. Volume is held and the
 * lift that hurt is swapped for something gentler, because the algorithm has no business pushing
 * through a joint that hurts, and a rule that merely weighs pain heavily will eventually
 * find a combination of answers that outvotes it.
 *
 * A workout with planned sets left out never adds any. Half a workout can feel easy because it was
 * half a workout.
 */
export function autoregulate(
  feedback: SessionFeedbackScores,
  isComplete: boolean,
): AutoregulationVerdict {
  if (feedback.jointPain >= 2) {
    return {
      setDelta: 0,
      volumeHeld: true,
      swapLifts: true,
      reasons: ['joint pain'],
    }
  }

  let setDelta = 0
  const reasons: string[] = []

  if (feedback.pump <= 0) {
    setDelta += 1
    reasons.push('low pump')
  }
  if (feedback.soreness <= 0) {
    setDelta += 1
    reasons.push('no soreness at all')
  }
  if (feedback.soreness >= 2) {
    setDelta -= 1
    reasons.push('still sore going in')
  }
  if (feedback.workload <= 0) {
    setDelta += 1
    reasons.push('session felt easy')
  }
  if (feedback.workload >= 2) {
    setDelta -= 1
    reasons.push('effort past the line')
  }

  if (setDelta > 0 && !isComplete) {
    return {
      setDelta: 0,
      volumeHeld: false,
      swapLifts: false,
      reasons: ['some planned sets left out'],
    }
  }

  return {
    setDelta: Math.max(-MAX_SET_DELTA, Math.min(MAX_SET_DELTA, setDelta)),
    volumeHeld: false,
    swapLifts: false,
    reasons,
  }
}

/** A lift swap as the browser needs it: names and outcomes, not two whole exercises. */
export interface LiftSwapSummary {
  exerciseId: string
  from: string
  /** Null when the lift stays. */
  to: string | null
  /** `TODAY_ONLY` is a lift that stood in for a planned one, so the plan has nothing to change. */
  outcome: LiftSwapOutcome | 'TODAY_ONLY'
}

/** The sentence shown back to the user before they accept the adjustment. */
export function describeVerdict(
  verdict: AutoregulationVerdict,
  muscles: readonly BudgetedMuscle[],
  dayName: string,
  /** Null when the block has no later session to change. */
  swaps: readonly LiftSwapSummary[] | null,
  painfulJoint: Joint | null,
  /** False when the user was not sure which lift hurt. */
  liftNamed: boolean,
  /** Lifts with a set under the rep range today. */
  missedLifts: readonly string[] = [],
): string {
  const readable = muscles.map((muscle) => muscle.toLowerCase().replaceAll('_', ' '))
  const list =
    readable.length > 1
      ? `${readable.slice(0, -1).join(', ')} and ${readable[readable.length - 1]}`
      : (readable[0] ?? 'the muscles you trained')

  if (verdict.volumeHeld) {
    const text = describeJointPain(dayName, swaps, painfulJoint)
    if (liftNamed) return text
    const suspects = painfulJoint ? `that loads your ${jointName(painfulJoint)} ` : ''
    return `${text} Nothing you keep from today ${suspects}goes up next time, since any of it could be the cause.`
  }
  if (verdict.setDelta > 0) {
    return `Adding ${verdict.setDelta} set${verdict.setDelta > 1 ? 's' : ''} to ${list} next ${dayName}.`
  }
  if (verdict.setDelta < 0) {
    const cut = Math.abs(verdict.setDelta)
    return `Cutting ${cut} set${cut > 1 ? 's' : ''} from ${list} next ${dayName}, and the weights stay the same.`
  }
  return missedLifts.length > 0
    ? 'Same sets next time.'
    : 'Same sets next time. Add weight or a rep where you can.'
}

/** `LOWER_BACK` as it reads mid-sentence. */
export function jointName(joint: Joint): string {
  return joint.toLowerCase().replaceAll('_', ' ')
}

/**
 * Says what will happen to each lift by name, including when nothing will.
 *
 * A lift that hurt and has no gentler variant comes back next time, and somebody in pain has
 * to hear that here rather than find it in the rack.
 */
function describeJointPain(
  dayName: string,
  swaps: readonly LiftSwapSummary[] | null,
  painfulJoint: Joint | null,
): string {
  if (!swaps) {
    return `There is no later ${dayName} in this block to change. Joint pain is a stop sign, so leave out whatever hurt until it settles.`
  }

  const joint = painfulJoint ? jointName(painfulJoint) : 'joint'
  const keptAs = (outcome: LiftSwapSummary['outcome']) =>
    swaps.filter((swap) => swap.outcome === outcome).map((swap) => swap.from)
  const uninvolved = keptAs('NOT_INVOLVED')
  const stuck = keptAs('NOTHING_GENTLER')

  const sentences = [`Same number of sets next ${dayName}.`]

  if (swaps.length === 0) {
    sentences.push('Joint pain is a stop sign, so leave out whatever hurt until it settles.')
    return sentences.join(' ')
  }

  if (uninvolved.length === swaps.length) {
    sentences.push(
      `None of its main lifts ask much of your ${joint}, so nothing is swapped.`,
      'Joint pain is a stop sign, so leave out whatever hurt until it settles.',
    )
    return sentences.join(' ')
  }

  for (const { from, to, outcome } of swaps) {
    if (outcome === 'SPARES_JOINT') {
      sentences.push(`${from} is swapped for ${to}, which should ask less of your ${joint}.`)
    }
    if (outcome === 'LESS_TIRING') sentences.push(`${from} is swapped for ${to}.`)
  }

  if (uninvolved.length > 0) {
    const one = uninvolved.length === 1
    sentences.push(
      `${uninvolved.join(' and ')} ${one ? 'stays, because it asks' : 'stay, because they ask'} little of your ${joint}.`,
    )
  }

  const stoodIn = keptAs('TODAY_ONLY')
  if (stoodIn.length > 0) {
    const one = stoodIn.length === 1
    sentences.push(
      `${stoodIn.join(' and ')} ${one ? 'was' : 'were'} only for today. New plans avoid ${one ? 'it' : 'them'} for ${PAINFUL_LIFT_WEEKS} weeks.`,
    )
  }

  if (stuck.length === 0) return [...sentences, 'Joint pain is a stop sign.'].join(' ')

  const one = stuck.length === 1
  sentences.push(
    `${stuck.join(' and ')} ${one ? 'stays' : 'stay'}, because your equipment has no gentler lift for the same muscle at these reps.`,
    `Joint pain is a stop sign, so skip ${one ? 'it' : 'them'} if it still hurts.`,
  )
  return sentences.join(' ')
}
