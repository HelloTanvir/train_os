import type { Equipment, Unit } from '@/lib/validation/domain'
import type { GymWeights } from '@/lib/validation/gym'
import { estimateOneRepMax, loadForReps, type WorkingSet } from './e1rm'
import { barbellWeights } from './plates'

/**
 * The smallest load step you can actually make on a given piece of equipment, which is
 * what double progression adds when every set hits the top of the rep range.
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

/** What decides which weights a lift can be done with. */
export interface LoadSource {
  equipment: Equipment
  unit: Unit
  /** Null until the user has said what their gym has, and then the usual steps apply. */
  gym: GymWeights | null
}

/** Heavier than anyone loads a bar, so the list always reaches past the weight in question. */
const HEAVIEST_BARBELL: Record<Unit, number> = { KG: 600, LB: 1300 }

/**
 * Every weight the user's gym has for a lift, lightest first. Null where that is not known, which
 * leaves the usual steps: machines and cables always, and dumbbells until some are listed.
 */
function gymLoads({ equipment, unit, gym }: LoadSource): readonly number[] | null {
  if (!gym) return null
  if (equipment === 'BARBELL') return barbellWeights(gym.plates, unit, HEAVIEST_BARBELL[unit])
  return equipment === 'DUMBBELL' && gym.dumbbells.length > 0 ? gym.dumbbells : null
}

/** The nearest weight there is. The heavier one when two are as near. */
export function nearestLoad(weight: number, source: LoadSource): number {
  const loads = gymLoads(source)
  if (!loads) return roundToIncrement(weight, loadIncrement(source.equipment, source.unit))
  return loads.reduce((best, load) =>
    Math.abs(load - weight) <= Math.abs(best - weight) ? load : best,
  )
}

/** The heaviest weight there is that is no heavier than this, or the lightest there is. */
export function loadAtMost(weight: number, source: LoadSource): number {
  const loads = gymLoads(source)
  if (loads) return loads.findLast((load) => load <= weight) ?? loads[0] ?? weight
  const increment = loadIncrement(source.equipment, source.unit)
  return Math.max(roundDownToIncrement(weight, increment), increment)
}

/**
 * A weight the user is staying at, brought down to one the gym has. Never up, which a lift held for
 * pain relies on: below the lightest the gym has, it stays as it is.
 */
export function loadToRepeat(weight: number, source: LoadSource): number {
  return gymLoads(source)?.findLast((load) => load <= weight) ?? weight
}

/** The next weight up or down, for the buttons beside the number. Stops at the last one. */
export function stepLoad(weight: number, direction: 1 | -1, source: LoadSource): number {
  const loads = gymLoads(source)
  if (loads) {
    const next =
      direction === 1
        ? loads.find((load) => load > weight)
        : loads.findLast((load) => load < weight)
    return next ?? weight
  }
  const increment = loadIncrement(source.equipment, source.unit)
  return Math.max(roundToIncrement(weight + direction * increment, increment), 0)
}

/**
 * The heaviest load there is that this set says would allow the target reps, never lighter than
 * the lightest one there is.
 */
export function fittingLoad(
  set: WorkingSet,
  target: { reps: number; rir: number },
  source: LoadSource,
): number {
  return loadAtMost(loadForReps(estimateOneRepMax(set), target), source)
}

export type LoadIncrease =
  | { weight: number }
  /** There is a heavier one, but the sets do not say it would allow the target reps yet. */
  | { weight: null; heavier: number | null }

/**
 * The load to attempt next time, once the rep range is filled.
 *
 * On the usual steps that is one step up. Snapping after adding means a hand-typed 93 kg becomes
 * 95 kg rather than 95.5 kg.
 *
 * With the gym's own weights the next one can be half as heavy again, so the weakest set has to
 * say it fits. It goes no further than the usual step unless the gym has nothing that close.
 */
export function nextLoad(
  sets: readonly WorkingSet[],
  target: { reps: number; rir: number },
  source: LoadSource,
): LoadIncrease {
  const weight = Math.min(...sets.map((set) => set.weight))
  const loads = gymLoads(source)
  if (!loads) return { weight: stepLoad(weight, 1, source) }

  const heavier = loads.find((load) => load > weight)
  if (heavier === undefined) return { weight: null, heavier: null }
  // Nothing was on it, so there is nothing to size the next one from.
  if (weight === 0) return { weight: heavier }

  const usual = weight + loadIncrement(source.equipment, source.unit)
  const fitting = Math.min(...sets.map((set) => loadForReps(estimateOneRepMax(set), target)))
  const limit = Math.min(Math.max(usual, heavier), fitting)
  const next = loads.findLast((load) => load > weight && load <= limit)
  return next === undefined ? { weight: null, heavier } : { weight: next }
}
