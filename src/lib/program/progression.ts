import { nextLoad } from '@/lib/training/load'
import type { Equipment, Unit } from '@/lib/validation/domain'
import { BLOCK_WEEKS } from './generate'

export interface WeekPrescription {
  /** One-based, matching how the block is talked about. */
  weekIndex: number
  rirLow: number
  rirHigh: number
  /** "2 RIR", "0-1 RIR", "Deload". */
  label: string
  isDeload: boolean
}

/**
 * §7.8's ramp: load stays where it is and effort climbs, then the last week halves the
 * volume while the loads stay put.
 *
 * Keeping load fixed through the deload is the part people get wrong. Dropping the weight
 * as well turns a deload into detraining — the point is to shed fatigue while keeping the
 * skill and the tension the block has been building.
 */
const WEEKS: readonly WeekPrescription[] = [
  { weekIndex: 1, rirLow: 3, rirHigh: 3, label: '3 RIR', isDeload: false },
  { weekIndex: 2, rirLow: 2, rirHigh: 2, label: '2 RIR', isDeload: false },
  { weekIndex: 3, rirLow: 2, rirHigh: 2, label: '2 RIR', isDeload: false },
  { weekIndex: 4, rirLow: 1, rirHigh: 1, label: '1 RIR', isDeload: false },
  { weekIndex: 5, rirLow: 0, rirHigh: 1, label: '0-1 RIR', isDeload: false },
  { weekIndex: 6, rirLow: 3, rirHigh: 4, label: 'Deload', isDeload: true },
]

export function blockWeeks(): readonly WeekPrescription[] {
  return WEEKS
}

export function weekPrescription(weekIndex: number): WeekPrescription {
  const week = WEEKS[Math.min(Math.max(weekIndex, 1), BLOCK_WEEKS) - 1]
  if (!week) throw new Error(`No prescription for week ${weekIndex}.`)
  return week
}

/** Deload volume, rounded up so a three-set slot becomes two rather than one. */
export function setsForWeek(targetSets: number, weekIndex: number): number {
  return weekPrescription(weekIndex).isDeload ? Math.max(1, Math.ceil(targetSets / 2)) : targetSets
}

export interface PerformedSet {
  weight: number
  reps: number
  rir: number
}

export type ProgressionAction = 'ADD_LOAD' | 'ADD_REPS' | 'HOLD'

export interface ProgressionVerdict {
  action: ProgressionAction
  /** Present only when the action is ADD_LOAD. */
  nextWeight?: number
  /** The rep count to aim for next session. */
  nextRepTarget: number
  reason: string
}

export interface ProgressionInput {
  /** Working sets only, in the order they were performed. */
  sets: readonly PerformedSet[]
  repRangeLow: number
  repRangeHigh: number
  /** The week's RIR target. A set at more RIR than this was not hard enough to count. */
  targetRir: number
  /** How many sets were prescribed. Fewer performed means the range was not filled. */
  prescribedSets: number
  equipment: Equipment
  unit: Unit
}

/**
 * Double progression, per §7.8.
 *
 * Reps climb inside the range at a fixed load until every set reaches the top of the range
 * at the target effort; only then does the load go up, and the reps drop back to the bottom.
 * Adding load before the range is filled means never actually accumulating reps at a given
 * weight, which is what makes progression unreadable.
 *
 * "Every set" is deliberate. One set at the top of the range and three below it is not a
 * session that earned more weight.
 */
export function progressExercise(input: ProgressionInput): ProgressionVerdict {
  const working = input.sets
  if (working.length === 0) {
    return {
      action: 'HOLD',
      nextRepTarget: input.repRangeLow,
      reason: 'Nothing logged for this lift last time.',
    }
  }

  const weights = working.map((set) => set.weight)
  const workingLoad = Math.min(...weights)
  /*
   * Double progression compares like with like, so every set has to have been at the same
   * load. A drop set — 100kg then 60kg then 60kg, all at the top of the range — used to read
   * as "every set filled the range" and add load off the 100kg top set, prescribing a weight
   * the lifter had managed exactly once.
   */
  const oneLoadThroughout = weights.every((weight) => weight === workingLoad)
  const performedEnough = working.length >= input.prescribedSets
  const filledTheRange = working.every(
    (set) => set.reps >= input.repRangeHigh && set.rir <= input.targetRir,
  )

  if (filledTheRange && oneLoadThroughout && performedEnough) {
    return {
      action: 'ADD_LOAD',
      nextWeight: nextLoad(workingLoad, input.equipment, input.unit),
      nextRepTarget: input.repRangeLow,
      reason: `All ${working.length} sets hit ${input.repRangeHigh} reps at ${input.targetRir} RIR, so the load goes up and the reps reset.`,
    }
  }

  if (filledTheRange && !oneLoadThroughout) {
    return {
      action: 'HOLD',
      nextRepTarget: input.repRangeHigh,
      reason: `The sets were not all at the same weight, so there is nothing to compare. Run ${workingLoad} across every set first.`,
    }
  }

  if (filledTheRange && !performedEnough) {
    return {
      action: 'HOLD',
      nextRepTarget: input.repRangeHigh,
      reason: `${working.length} of ${input.prescribedSets} sets logged. The load moves when the whole prescription is filled.`,
    }
  }

  const belowTheRange = working.some((set) => set.reps < input.repRangeLow)
  if (belowTheRange) {
    return {
      action: 'HOLD',
      nextRepTarget: input.repRangeLow,
      reason: `A set came in under ${input.repRangeLow} reps. Same weight again until the range is clean.`,
    }
  }

  const lowestReps = Math.min(...working.map((set) => set.reps))
  return {
    action: 'ADD_REPS',
    nextRepTarget: Math.min(lowestReps + 1, input.repRangeHigh),
    reason: `Same weight, one more rep where you can. The load moves when every set reaches ${input.repRangeHigh}.`,
  }
}
