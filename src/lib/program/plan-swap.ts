import { alternativesFor } from './adjust'
import type { CatalogueExercise } from './catalogue'
import type { ComposedDay, ComposedSlot } from './compose'
import { isDroppable } from './drop-sets'
import { fitsAnchorReps, repsAfterSwap, type AnchorReps } from './rep-range'
import { pairSupersets, type GroupingChoice } from './supersets'

type Equipment = ReadonlySet<CatalogueExercise['equipment']>

/**
 * What can take a lift's place for the rest of the plan, in the order a one-day swap has them.
 *
 * Nothing the plan already has on any day, or swapping back would take it out of that day too.
 */
export function planSwapOptions(
  days: readonly ComposedDay[],
  liftId: string,
  /** Lifts that may be chosen, so without ones that hurt or are unwanted. */
  candidates: readonly CatalogueExercise[],
  availableEquipment: Equipment,
): CatalogueExercise[] {
  const slot = days.flatMap((day) => day.slots).find(({ exercise }) => exercise.id === liftId)
  if (!slot) return []
  const free = candidates.filter((lift) => !days.some((day) => hasLift(day, lift.id)))
  return alternativesFor(slot, free, availableEquipment)
}

/**
 * The plan with one lift in place of another, on every day that has it, or the new lift's progress
 * would be split from the old one's. Sets and rest stay as they were, and so do the reps, unless only
 * one of the two is trained as heavy as the plan asks of its main lifts.
 *
 * A day that already has the new lift keeps the old one, as does one that asks for reps the new
 * lift is not for. Null when no day changes.
 */
export function swapInPlan(
  days: readonly ComposedDay[],
  fromId: string,
  to: CatalogueExercise,
  availableEquipment: Equipment,
  choice: GroupingChoice,
  /** The plan's own reps for its main lifts, so that swapping back brings them back. */
  anchorReps?: AnchorReps,
): ComposedDay[] | null {
  const repsFor = (slot: ComposedSlot) =>
    anchorReps && slot.role === 'ANCHOR' && fitsAnchorReps(to, anchorReps)
      ? { repRangeLow: anchorReps.repLow, repRangeHigh: anchorReps.repHigh }
      : repsAfterSwap(slot, to)
  let isChanged = false
  const changed = days.map((day) => {
    if (hasLift(day, to.id)) return day
    const slots = day.slots.map((slot) => {
      const isSwapped =
        slot.exercise.id === fromId && alternativesFor(slot, [to], availableEquipment).length > 0
      if (!isSwapped) return { ...slot }
      isChanged = true
      const hasDropSet = slot.hasDropSet && isDroppable(to.equipment)
      return { ...slot, ...repsFor(slot), exercise: to, hasDropSet }
    })
    if (!slots.some(({ exercise }) => exercise.id === to.id)) return day
    pairSupersets(slots, choice)
    return { ...day, slots }
  })
  return isChanged ? changed : null
}

const hasLift = (day: ComposedDay, liftId: string): boolean =>
  day.slots.some(({ exercise }) => exercise.id === liftId)
