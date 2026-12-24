import type { BudgetedMuscle } from '@/lib/validation/domain'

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

export interface AutoregulationVerdict {
  /** Sets to add or remove from the muscles trained that day, at their next occurrence. */
  setDelta: number
  /** Joint pain holds volume where it is, whatever else the answers say. */
  volumeHeld: boolean
  /** Joint pain also swaps the day's anchor for a lower-fatigue variant. */
  swapAnchor: boolean
  /** What drove the number, in the user's words. */
  reasons: string[]
}

/**
 * §7.9. Turns four taps into a set-count change for the muscles trained that day.
 *
 * Joint pain overrides everything. Not "counts for more" — overrides. Volume is held and the
 * anchor is swapped for something gentler, because the algorithm has no business pushing
 * through a joint that hurts, and a rule that merely weighs pain heavily will eventually
 * find a combination of answers that outvotes it.
 */
export function autoregulate(feedback: SessionFeedbackScores): AutoregulationVerdict {
  if (feedback.jointPain >= 2) {
    return {
      setDelta: 0,
      volumeHeld: true,
      swapAnchor: true,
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

  return {
    setDelta: Math.max(-MAX_SET_DELTA, Math.min(MAX_SET_DELTA, setDelta)),
    volumeHeld: false,
    swapAnchor: false,
    reasons,
  }
}

/** An anchor by name, and what replaces it if joint pain is reported. */
export interface NamedAnchorSwap {
  from: string
  /** Null when nothing gentler exists, so the lift stays. */
  to: string | null
}

/** The sentence shown back to the user before they accept the adjustment. */
export function describeVerdict(
  verdict: AutoregulationVerdict,
  muscles: readonly BudgetedMuscle[],
  dayName: string,
  anchorSwaps: readonly NamedAnchorSwap[],
): string {
  const readable = muscles.map((muscle) => muscle.toLowerCase().replaceAll('_', ' '))
  const list =
    readable.length > 1
      ? `${readable.slice(0, -1).join(', ')} and ${readable[readable.length - 1]}`
      : (readable[0] ?? 'the muscles you trained')

  if (verdict.volumeHeld) return describeJointPain(dayName, anchorSwaps)
  if (verdict.setDelta > 0) {
    return `Adding ${verdict.setDelta} set${verdict.setDelta > 1 ? 's' : ''} to ${list} next ${dayName}.`
  }
  if (verdict.setDelta < 0) {
    const cut = Math.abs(verdict.setDelta)
    return `Cutting ${cut} set${cut > 1 ? 's' : ''} from ${list} next ${dayName}, load stays flat.`
  }
  return 'Volume unchanged. Same sets — add load or a rep where you can.'
}

/**
 * Says what will happen to each anchor by name, including when nothing will.
 *
 * A lift that hurt and has no gentler variant comes back next time, and somebody in pain has
 * to hear that here rather than find it in the rack.
 */
function describeJointPain(dayName: string, anchorSwaps: readonly NamedAnchorSwap[]): string {
  if (anchorSwaps.length === 0) {
    return `There is no later ${dayName} in this block to change. Joint pain is a stop sign, so leave out whatever hurt until it settles.`
  }

  const swapped = anchorSwaps.filter((swap) => swap.to !== null)
  const kept = anchorSwaps.filter((swap) => swap.to === null).map((swap) => swap.from)

  const sentences = [`Volume holds next ${dayName}.`]
  for (const { from, to } of swapped) sentences.push(`${from} is swapped for ${to}.`)

  if (kept.length === 0) return [...sentences, 'Joint pain is a stop sign.'].join(' ')

  const one = kept.length === 1
  sentences.push(
    `${kept.join(' and ')} ${one ? 'stays' : 'stay'}, because your equipment has no gentler lift for the same muscle at these reps.`,
    `Joint pain is a stop sign, so skip ${one ? 'it' : 'them'} if it still hurts.`,
  )
  return sentences.join(' ')
}
