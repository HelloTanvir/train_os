import type { CatalogueExercise } from './catalogue'
import type { Constraints } from './constraints'
import { trimToTimeBudget, type ComposedDay, type TrimmedSlot } from './compose'
import { placeDropSets } from './drop-sets'
import { newSelectionState, selectForPattern, type SelectionOptions } from './select'

/**
 * Keeps the anchors, replaces everything else.
 *
 * Changes the accessories mid-block. Anchors are the lifts the block's progression is measured on, so they
 * stay put and their history stays comparable; the accessories rotate, which is what the
 * user asked for when they said they were bored.
 *
 * The current selection is seeded into the "already used" set, so every slot prefers
 * something it is not already running. A pattern with only one option in the user's gym
 * keeps that option rather than being emptied — a rotation that removes work is not a
 * rotation.
 *
 * The clock is rechecked afterwards, because a swap can change how long a session takes: a
 * unilateral replacement costs close to double the time of the bilateral lift it replaced,
 * and three of them on one day put a sixty-minute session at sixty-two. Anything that no
 * longer fits comes off the bottom, exactly as it would during generation.
 */
export function swapAccessories(
  days: readonly ComposedDay[],
  catalogue: readonly CatalogueExercise[],
  options: SelectionOptions,
  limits: Constraints,
): { days: ComposedDay[]; trimmed: TrimmedSlot[] } {
  const state = newSelectionState()

  for (const day of days) {
    for (const slot of day.slots) {
      if (slot.role === 'ANCHOR') {
        state.used.add(slot.exercise.id)
        if (slot.exercise.isStretchBiased) {
          state.stretchCovered.add(slot.exercise.primaryMuscle as never)
        }
      }
    }
  }

  // Everything currently in the plan counts as taken, so a fresh option wins. If the pattern
  // has nothing else available the current lift comes back, which is correct — a rotation
  // that removes work is not a rotation.
  for (const day of days) {
    for (const slot of day.slots) state.used.add(slot.exercise.id)
  }

  const rotated = days.map((day) => ({
    ...day,
    slots: day.slots.map((slot) => {
      if (slot.role === 'ANCHOR') return { ...slot }
      const replacement = selectForPattern(
        slot.exercise.movementPattern,
        catalogue,
        state,
        options,
        slot.role,
      )
      return { ...slot, exercise: replacement ?? slot.exercise }
    }),
  }))

  // Taken off first, or the time they need could cost a lift.
  for (const slot of rotated.flatMap((day) => day.slots)) slot.hasDropSet = false
  const trimmed = trimToTimeBudget(rotated, limits)
  placeDropSets(rotated, limits)
  return { days: rotated, trimmed }
}

/** How many accessory slots actually changed hands. */
export function countRotated(
  before: readonly ComposedDay[],
  after: readonly ComposedDay[],
): number {
  let changed = 0

  before.forEach((day, dayIndex) => {
    day.slots.forEach((slot, slotIndex) => {
      const replacement = after[dayIndex]?.slots[slotIndex]
      if (replacement && replacement.exercise.id !== slot.exercise.id) changed += 1
    })
  })

  return changed
}
