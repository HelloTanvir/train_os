import { effectiveReps, type WorkingSet } from '@/lib/training/e1rm'
import { fittingLoad, loadIncrement } from '@/lib/training/load'
import type { Equipment, Unit } from '@/lib/validation/domain'

/** What a lift asks for, as far as finding its first weight goes. */
export interface StartingLoadTarget {
  repRangeLow: number
  repRangeHigh: number
  targetRir: number
  equipment: Equipment
  unit: Unit
}

export type StartingLoadFit = 'FITS' | 'TOO_LIGHT' | 'TOO_HEAVY'

/** A band has no weight to size, and a bodyweight lift starts at none. */
export function hasStartingLoad(equipment: Equipment): boolean {
  return equipment !== 'BODYWEIGHT' && equipment !== 'BAND'
}

/**
 * The weight for the next set of a lift the user has never done, sized from the set just done.
 *
 * Nothing is guessed before that set. There is no history to work from, and a figure converted
 * from another lift or from body weight would still need a set to correct it.
 *
 * A new weight aims at the bottom of the range, so there are reps left to climb. People tend to
 * underestimate the reps they had left, which makes it err light.
 */
export function nextStartingLoad(
  set: WorkingSet,
  target: StartingLoadTarget,
): { weight: number; fit: StartingLoadFit } {
  const { repRangeLow, repRangeHigh, targetRir, equipment, unit } = target
  const same = { weight: set.weight, fit: 'FITS' } as const
  if (!hasStartingLoad(equipment) || set.weight <= 0) return same

  const fitting = fittingLoad(
    set,
    { reps: repRangeLow, rir: targetRir },
    loadIncrement(equipment, unit),
  )

  // Reps left in reserve count, so a set stopped early at a weight that suits changes nothing.
  if (set.reps < repRangeLow && fitting < set.weight) return { weight: fitting, fit: 'TOO_HEAVY' }
  if (effectiveReps(set) > repRangeHigh + targetRir && fitting > set.weight) {
    return { weight: fitting, fit: 'TOO_LIGHT' }
  }
  return same
}
