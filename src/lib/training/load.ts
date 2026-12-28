import type { Equipment, Unit } from '@/lib/validation/domain'
import { estimateOneRepMax, loadForReps, type WorkingSet } from './e1rm'

/**
 * The smallest load step you can actually make on a given piece of equipment, which is
 * what §7.8's double progression adds when every set hits the top of the rep range.
 *
 * These are the common floors, not universal truths — a gym with 0.5 kg fractional plates
 * can go finer and a pin-loaded stack may only go in 5s. Erring small means the engine
 * suggests a jump the user can always make.
 */
const INCREMENTS: Record<Equipment, Record<Unit, number>> = {
  BARBELL: { KG: 2.5, LB: 5 },
  DUMBBELL: { KG: 2.5, LB: 5 },
  MACHINE: { KG: 5, LB: 10 },
  CABLE: { KG: 2.5, LB: 5 },
  BODYWEIGHT: { KG: 2.5, LB: 5 },
  KETTLEBELL: { KG: 4, LB: 10 },
  BAND: { KG: 2.5, LB: 5 },
  OTHER: { KG: 2.5, LB: 5 },
}

export function loadIncrement(equipment: Equipment, unit: Unit): number {
  return INCREMENTS[equipment][unit]
}

/** Snaps a load onto the grid the plates or the stack actually allow. */
export function roundToIncrement(weight: number, increment: number): number {
  return Number((Math.round(weight / increment) * increment).toFixed(2))
}

const POUNDS_PER_KILOGRAM = 2.20462

/**
 * A load in the other unit, to the nearest quarter: the smallest step either set of plates makes,
 * and coarse enough that 225 lb stored as 102.06 kg comes back as 225.
 */
export function convertLoad(weight: number, from: Unit, to: Unit): number {
  if (from === to) return weight
  const converted = from === 'KG' ? weight * POUNDS_PER_KILOGRAM : weight / POUNDS_PER_KILOGRAM
  return roundToIncrement(converted, 0.25)
}

/** `roundToIncrement`, but never up: for a load that has to be light enough. */
export function roundDownToIncrement(weight: number, increment: number): number {
  return Number((Math.floor(weight / increment) * increment).toFixed(2))
}

/**
 * The heaviest load on the grid that this set says would allow the target reps, never lighter
 * than the lightest one there is.
 */
export function fittingLoad(
  set: WorkingSet,
  target: { reps: number; rir: number },
  increment: number,
): number {
  const load = loadForReps(estimateOneRepMax(set), target)
  return Math.max(roundDownToIncrement(load, increment), increment)
}

/**
 * The load to attempt next time. Snapping after adding means a hand-typed 93 kg becomes
 * 95 kg rather than 95.5 kg — the grid wins, because that is what is on the rack.
 */
export function nextLoad(weight: number, equipment: Equipment, unit: Unit): number {
  const increment = loadIncrement(equipment, unit)
  return roundToIncrement(weight + increment, increment)
}
