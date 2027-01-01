import { SUPERSET_TRANSITION_SECONDS } from './supersets'

/**
 * How long a session takes, in seconds.
 *
 * Rest dominates. Four anchor sets at three minutes' rest is twelve minutes of standing
 * still, which is why a sixty-minute session fits far fewer slots than it looks like it
 * should — and why the trimming rule exists at all.
 */
export const WORK_SECONDS_PER_SET = 45
/** Both sides plus the switch. A unilateral slot costs close to double. */
export const UNILATERAL_WORK_SECONDS_PER_SET = 75
/** Warming up the first heavy lift. Later exercises inherit most of it. */
export const SESSION_WARMUP_SECONDS = 300

/** Two drops: a moment to change the weight, and a short set. */
export const DROP_SET_SECONDS = 70

export interface TimedSlot {
  targetSets: number
  restSeconds: number
  supersetGroup: string | null
  hasDropSet?: boolean
  exercise: { isUnilateral: boolean }
}

function workSeconds(slot: TimedSlot): number {
  return slot.exercise.isUnilateral ? UNILATERAL_WORK_SECONDS_PER_SET : WORK_SECONDS_PER_SET
}

function soloSeconds(slot: TimedSlot): number {
  return slot.targetSets * (workSeconds(slot) + slot.restSeconds)
}

/**
 * A pair alternates: one set of each, a short transition between them, and the full rest
 * only once per round. That is where the time saving comes from — the rest after the first
 * exercise is spent doing the second.
 */
function pairSeconds(first: TimedSlot, second: TimedSlot): number {
  const rounds = Math.max(first.targetSets, second.targetSets)
  const restAfterRound = Math.max(first.restSeconds, second.restSeconds)
  let total = 0

  for (let round = 1; round <= rounds; round += 1) {
    const firstWorks = round <= first.targetSets
    const secondWorks = round <= second.targetSets
    if (firstWorks) total += workSeconds(first)
    if (firstWorks && secondWorks) total += SUPERSET_TRANSITION_SECONDS
    if (secondWorks) total += workSeconds(second)
    total += restAfterRound
  }

  return total
}

export function estimateSessionSeconds(slots: readonly TimedSlot[]): number {
  if (slots.length === 0) return 0

  let total =
    SESSION_WARMUP_SECONDS + slots.filter((slot) => slot.hasDropSet).length * DROP_SET_SECONDS
  const consumed = new Set<number>()

  slots.forEach((slot, index) => {
    if (consumed.has(index)) return

    const partnerIndex =
      slot.supersetGroup === null
        ? -1
        : slots.findIndex((other, i) => i > index && other.supersetGroup === slot.supersetGroup)

    if (partnerIndex === -1) {
      total += soloSeconds(slot)
      return
    }

    const partner = slots[partnerIndex]
    if (!partner) {
      total += soloSeconds(slot)
      return
    }

    consumed.add(partnerIndex)
    total += pairSeconds(slot, partner)
  })

  return total
}

export const estimateSessionMinutes = (slots: readonly TimedSlot[]): number =>
  Math.round(estimateSessionSeconds(slots) / 60)
