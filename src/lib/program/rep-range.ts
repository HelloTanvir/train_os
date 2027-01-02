import type { CatalogueExercise } from './catalogue'
import { ROLE_PRESCRIPTION } from './patterns'

type RepRanged = Pick<CatalogueExercise, 'defaultRepLow' | 'defaultRepHigh'>

/** Whether a lift is ever trained in these reps. Touching at one end is enough. */
export function overlapsRepRange(exercise: RepRanged, low: number, high: number): boolean {
  return exercise.defaultRepLow <= high && exercise.defaultRepHigh >= low
}

/** How far a lift's usual rep range sits from the given one. */
export function repRangeGap(exercise: RepRanged, low: number, high: number): number {
  return Math.abs(exercise.defaultRepLow - low) + Math.abs(exercise.defaultRepHigh - high)
}

export interface AnchorReps {
  repLow: number
  repHigh: number
}

/** Whether a lift can be loaded for an anchor's reps, which a flye or a back extension cannot. */
export function fitsAnchorReps(
  exercise: RepRanged,
  { repLow, repHigh }: AnchorReps = ROLE_PRESCRIPTION.ANCHOR,
): boolean {
  return overlapsRepRange(exercise, repLow, repHigh)
}

export interface SlotReps {
  repRangeLow: number
  repRangeHigh: number
}

/**
 * The reps a slot asks for once another lift stands in it.
 *
 * They stay the slot's, except in a strength plan's heavy slots, since few lifts are ever trained for
 * three. A dumbbell press in place of a heavy bench press gets a main lift's usual reps, or a sore
 * shoulder would find no way out.
 */
export function repsAfterSwap(slot: SlotReps, exercise: RepRanged): SlotReps {
  const { repRangeLow, repRangeHigh } = slot
  const { repLow, repHigh } = ROLE_PRESCRIPTION.ANCHOR
  const isHeavy = repRangeLow < repLow && repRangeHigh < repHigh
  return isHeavy && !overlapsRepRange(exercise, repRangeLow, repRangeHigh)
    ? { repRangeLow: repLow, repRangeHigh: repHigh }
    : { repRangeLow, repRangeHigh }
}
