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

/** Whether a lift can be loaded for an anchor's reps, which a flye or a back extension cannot. */
export function fitsAnchorReps(exercise: RepRanged): boolean {
  const { repLow, repHigh } = ROLE_PRESCRIPTION.ANCHOR
  return overlapsRepRange(exercise, repLow, repHigh)
}
