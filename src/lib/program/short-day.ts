import type { SlotRole } from '@/lib/validation/domain'
import { estimateSessionSeconds, SESSION_WARMUP_SECONDS } from './time'

/** The answers to "How long do you have?". */
export const SHORT_DAY_MINUTES = [20, 30, 40] as const

/** A lift is cut to this many sets before any lift is left out. A product choice. */
export const SHORT_DAY_MIN_SETS = 2

export interface ShortenableSlot {
  role: SlotRole
  restSeconds: number
  supersetGroup: string | null
  isUnilateral: boolean
  /** What the whole workout asks for, sets already done included. */
  sets: number
  done: number
}

/**
 * How many sets each slot gets when there are only `minutes` left, in the order given. Zero leaves
 * the lift out.
 *
 * Sets go before lifts. Dropping whole lifts, as the plan's own clock does, leaves one lift at
 * thirty minutes on any day with two main lifts, because one of those with its rests and the
 * warm-up takes twenty. Each cut comes from the lift with the most sets left, the later one on a
 * tie. Only then are lifts left out: smaller ones first, from the end, and never the first main one.
 *
 * Work already done is never touched. Rests and pairs stay, so the sets that remain compare with
 * last week's.
 */
export function shortenDay(slots: readonly ShortenableSlot[], minutes: number): number[] {
  const kept = slots.map((slot) => ({ ...slot }))
  const started = kept.some((slot) => slot.done > 0)
  const firstMain = kept.find((slot) => slot.role === 'ANCHOR')

  const isOver = () => {
    const left = kept.map(({ sets, done, isUnilateral, ...slot }) => ({
      ...slot,
      targetSets: Math.max(sets - done, 0),
      exercise: { isUnilateral },
    }))
    return estimateSessionSeconds(left) - (started ? SESSION_WARMUP_SECONDS : 0) > minutes * 60
  }

  while (isOver()) {
    const fromTheEnd = kept.toReversed()
    const [longest] = fromTheEnd
      .filter((slot) => slot.sets > Math.max(slot.done, SHORT_DAY_MIN_SETS))
      .sort((a, b) => b.sets - b.done - (a.sets - a.done))
    if (longest) {
      longest.sets -= 1
      continue
    }

    const unstarted = fromTheEnd.filter(
      (slot) => slot.sets > 0 && slot.done === 0 && slot !== firstMain,
    )
    const leftOut =
      unstarted.find((slot) => slot.role === 'ISOLATION') ??
      unstarted.find((slot) => slot.role === 'SECONDARY') ??
      unstarted[0]
    if (!leftOut) break
    leftOut.sets = 0
  }

  return kept.map((slot) => slot.sets)
}
