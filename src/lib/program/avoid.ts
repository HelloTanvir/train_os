import { alternativesFor } from './adjust'
import type { CatalogueExercise } from './catalogue'
import type { ComposedDay, ComposedSlot } from './compose'
import { isDroppable } from './drop-sets'
import { isTooHard } from './experience'
import { repsAfterSwap } from './rep-range'
import { pairSupersets, type GroupingChoice } from './supersets'

/**
 * A plan without one lift, because the user never wants it.
 *
 * Each slot takes the closest lift for the same muscle and movement, one new to the plan where
 * there is one, and one too hard for the user only when nothing else fits. With nothing left that their equipment can do, the slot comes off: a lift someone
 * will not do is no training either way. A day's only slot stays, since an empty day cannot be
 * trained or finished.
 */
export function withoutLift(
  days: readonly ComposedDay[],
  unwantedId: string,
  /** Lifts that may be chosen, so without ones that hurt or are unwanted. */
  candidates: readonly CatalogueExercise[],
  availableEquipment: ReadonlySet<CatalogueExercise['equipment']>,
  choice: GroupingChoice,
): { days: ComposedDay[]; replacement: CatalogueExercise | null; removed: boolean } {
  const inPlan = new Set(days.flatMap((day) => day.slots.map((slot) => slot.exercise.id)))
  const suitable = candidates.filter((lift) => !isTooHard(lift, choice.experience))
  let replacement: CatalogueExercise | null = null
  let removed = false

  const pick = (slot: ComposedSlot, day: ComposedDay): CatalogueExercise | undefined => {
    const inDay = new Set(day.slots.map(({ exercise }) => exercise.id))
    const from = (allowed: readonly CatalogueExercise[]) =>
      alternativesFor(slot, allowed, availableEquipment)[0]
    // The same stand-in on every day, or the lift's progress would be split between two.
    const { id } = replacement ?? {}
    return (
      from(candidates.filter((lift) => lift.id === id)) ??
      from(suitable.filter((lift) => !inPlan.has(lift.id))) ??
      from(suitable.filter((lift) => !inDay.has(lift.id))) ??
      from(candidates.filter((lift) => !inDay.has(lift.id)))
    )
  }

  const changed = days.map((day) => {
    if (!day.slots.some((slot) => slot.exercise.id === unwantedId)) return day

    const slots = day.slots.flatMap((slot) => {
      if (slot.exercise.id !== unwantedId) return [{ ...slot }]
      const exercise = pick(slot, day)
      if (exercise) {
        replacement = exercise
        const hasDropSet = slot.hasDropSet && isDroppable(exercise.equipment)
        return [{ ...slot, ...repsAfterSwap(slot, exercise), exercise, hasDropSet }]
      }
      if (day.slots.length === 1) return [{ ...slot }]
      removed = true
      return []
    })
    pairSupersets(slots, choice)
    return { ...day, slots }
  })
  return { days: changed, replacement, removed }
}
