import type { BudgetedMuscle } from '@/lib/validation/domain'
import type { CatalogueExercise } from './catalogue'
import {
  MAX_DIRECT_SETS_PER_MUSCLE_PER_SESSION,
  MAX_SETS_PER_SLOT,
  MIN_SETS_PER_SLOT,
  type ComposedDay,
  type ComposedSlot,
} from './compose'

/** What the frozen plan becomes once this week's adjustments are applied to it. */
export interface AdjustedSlot extends ComposedSlot {
  /** What the program says, before autoregulation. Shown alongside so the change is visible. */
  plannedSets: number
}

/**
 * Applies §7.9's per-muscle set deltas to a day.
 *
 * Returns a new set of slots rather than mutating: the program itself is frozen, and the
 * whole reason adjustments live in their own table is so the planned number and the adapted
 * number are both still readable. Overwriting one with the other would throw away exactly
 * what the insights view exists to show.
 *
 * Anchors are never adjusted. Their set count is the constant that makes the block's load
 * progression comparable week to week.
 */
export function applyVolumeAdjustments(
  day: ComposedDay,
  deltas: ReadonlyMap<BudgetedMuscle, number>,
): AdjustedSlot[] {
  const slots: AdjustedSlot[] = day.slots.map((slot) => ({ ...slot, plannedSets: slot.targetSets }))

  for (const [muscle, delta] of deltas) {
    if (delta === 0) continue

    const affected = slots
      .filter((slot) => slot.exercise.primaryMuscle === muscle && slot.role !== 'ANCHOR')
      .sort((a, b) => (a.role === b.role ? a.order - b.order : a.role === 'ISOLATION' ? -1 : 1))

    let remaining = Math.abs(delta)

    for (const slot of affected) {
      while (remaining > 0) {
        if (delta > 0) {
          const wouldExceedSlot = slot.targetSets >= MAX_SETS_PER_SLOT
          const wouldExceedSession =
            directSets(slots, muscle) >= MAX_DIRECT_SETS_PER_MUSCLE_PER_SESSION
          if (wouldExceedSlot || wouldExceedSession) break
          slot.targetSets += 1
        } else {
          if (slot.targetSets <= MIN_SETS_PER_SLOT) break
          slot.targetSets -= 1
        }
        remaining -= 1
      }
      if (remaining === 0) break
    }
  }

  return slots
}

function directSets(slots: readonly AdjustedSlot[], muscle: BudgetedMuscle): number {
  return slots
    .filter((slot) => slot.exercise.primaryMuscle === muscle)
    .reduce((total, slot) => total + slot.targetSets, 0)
}

/**
 * A gentler exercise for the same slot, for when §7.9 reports real joint pain.
 *
 * Same movement pattern, lower fatigue cost, and not the one that hurt. Returns null when
 * there is nothing gentler available, which is honest — the alternative would be swapping
 * for the sake of swapping and calling it a fix.
 */
export function findLowerFatigueVariant(
  current: CatalogueExercise,
  catalogue: readonly CatalogueExercise[],
  availableEquipment: ReadonlySet<CatalogueExercise['equipment']>,
): CatalogueExercise | null {
  const gentler = catalogue
    .filter(
      (candidate) =>
        candidate.id !== current.id &&
        candidate.movementPattern === current.movementPattern &&
        candidate.fatigueCost < current.fatigueCost &&
        availableEquipment.has(candidate.equipment),
    )
    .sort((a, b) => a.fatigueCost - b.fatigueCost || (a.slug < b.slug ? -1 : 1))

  return gentler[0] ?? null
}
