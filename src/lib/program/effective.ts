import type { BudgetedMuscle } from '@/lib/validation/domain'
import { applyVolumeAdjustments, type AdjustableSlot, type AdjustedSlot } from './adjust'
import { setsForWeek, weekPrescription } from './progression'

export type EffectiveSlot<S extends AdjustableSlot = AdjustableSlot> = AdjustedSlot<S> & {
  /** What this week actually asks for, after adjustment and the deload. */
  effectiveSets: number
}

export interface EffectiveDay<S extends AdjustableSlot = AdjustableSlot> {
  weekIndex: number
  isDeload: boolean
  rirLabel: string
  slots: EffectiveSlot<S>[]
}

/**
 * What a day asks for *this* week, as opposed to what the frozen plan says.
 *
 * Three numbers coexist and all three are worth keeping: `plannedSets` is what the block was
 * built with, `targetSets` is that plus autoregulation, and `effectiveSets` is that halved if
 * this is the deload week. Collapsing them would make "why is today lighter than last week"
 * unanswerable, which is the question a deload most reliably produces.
 *
 * The order is not arbitrary. Adjustments describe the plan for a normal week, so they apply
 * first; the deload then halves whatever the plan came to. Halving first and adjusting after
 * would let a +2 adjustment cancel most of the deload out, which is the opposite of what a
 * deload is for.
 */
export function effectiveDay<S extends AdjustableSlot>(
  day: { slots: readonly S[] },
  weekIndex: number,
  adjustments: ReadonlyMap<BudgetedMuscle, number> = new Map(),
): EffectiveDay<S> {
  const week = weekPrescription(weekIndex)
  const adjusted = applyVolumeAdjustments(day, adjustments)

  return {
    weekIndex,
    isDeload: week.isDeload,
    rirLabel: week.label,
    slots: adjusted.map((slot) => ({
      ...slot,
      effectiveSets: setsForWeek(slot.targetSets, weekIndex),
    })),
  }
}

/** Total sets a day asks for this week — what the header counts. */
export function effectiveSetCount(day: { slots: readonly { effectiveSets: number }[] }): number {
  return day.slots.reduce((total, slot) => total + slot.effectiveSets, 0)
}
