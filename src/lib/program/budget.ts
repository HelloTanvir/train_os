import { BUDGETED_MUSCLES, type BudgetedMuscle, type Experience } from '@/lib/validation/domain'
import { EXPERIENCE_RULES } from './experience'

export interface MuscleBudget {
  /** Below this, the muscle is not being trained enough to grow. */
  floor: number
  /** What a normal block aims for. */
  target: number
  /** Past this, more sets buy very little and cost recovery everywhere else. */
  ceiling: number
}

/**
 * The weekly set budget per muscle.
 *
 * The productive range for most muscles is roughly ten to twenty hard sets a week, with
 * returns falling off sharply past twenty. Back carries a higher ceiling because it takes a
 * large share of its volume as secondary work; front delts, rear delts and abs a lower one,
 * because they are hit by nearly everything else.
 *
 * The targets sit at the lower-middle of that range rather than the top, deliberately. They
 * are what a well-run week aims for, not what a maximally recoverable week could absorb, and
 * a target nobody training four hours a week can reach turns the volume ledger into a wall of
 * red that says nothing. Raising one is what the priority mechanism is for.
 *
 * These are seeded into MuscleGroup and read back from there at runtime, so an admin can
 * move them. They live here rather than in the seed so the engine can be exercised without
 * a database, and the seed imports them rather than restating them.
 */
export const DEFAULT_MUSCLE_BUDGETS: Record<BudgetedMuscle, MuscleBudget> = {
  CHEST: { floor: 8, target: 12, ceiling: 20 },
  BACK: { floor: 10, target: 14, ceiling: 22 },
  FRONT_DELT: { floor: 6, target: 8, ceiling: 14 },
  SIDE_DELT: { floor: 8, target: 12, ceiling: 20 },
  REAR_DELT: { floor: 6, target: 8, ceiling: 16 },
  BICEPS: { floor: 8, target: 10, ceiling: 20 },
  TRICEPS: { floor: 6, target: 10, ceiling: 20 },
  QUADS: { floor: 8, target: 14, ceiling: 20 },
  HAMSTRINGS: { floor: 6, target: 10, ceiling: 18 },
  GLUTES: { floor: 6, target: 8, ceiling: 16 },
  CALVES: { floor: 6, target: 8, ceiling: 16 },
  ABS: { floor: 6, target: 8, ceiling: 14 },
}

/** §7.3. Raising one muscle is paid for by everything else — total fatigue is the budget. */
export const PRIORITY_BONUS_SETS = 5
export const DEPRIORITISED_PENALTY_SETS = 2

export type BudgetAdjustment = 'RAISED' | 'LOWERED' | 'CAPPED' | 'UNCHANGED'

export interface WeeklyTarget extends MuscleBudget {
  muscle: BudgetedMuscle
  /** The number this block is actually aiming at, after the priority trade. */
  weeklySets: number
  isPriority: boolean
  adjustment: BudgetAdjustment
}

/**
 * Turns the standing budget into this block's targets.
 *
 * Naming a priority muscle adds five sets to it and takes two from everything else, floored
 * at each muscle's minimum. That trade is not incidental — it is the whole mechanism, and
 * the program page states it plainly, because a user who thinks priority is free will keep
 * adding priorities until nothing recovers.
 *
 * A new lifter's targets start lower, and the trade is made from there.
 *
 * A priority raise is clamped at the ceiling. With the default numbers the clamp never
 * fires; it is there so that moving a target in the admin panel cannot quietly prescribe
 * volume nobody can recover from.
 */
export function weeklyTargets(
  budgets: Record<BudgetedMuscle, MuscleBudget>,
  priorityMuscles: readonly BudgetedMuscle[],
  experience: Experience,
): Map<BudgetedMuscle, WeeklyTarget> {
  const priorities = new Set(priorityMuscles)
  const hasPriority = priorities.size > 0
  const targets = new Map<BudgetedMuscle, WeeklyTarget>()

  for (const muscle of BUDGETED_MUSCLES) {
    const { floor, target, ceiling } = budgets[muscle]
    const budget = {
      floor,
      target: Math.max(floor, target - EXPERIENCE_RULES[experience].targetReduction),
      ceiling,
    }
    const isPriority = priorities.has(muscle)

    let weeklySets: number
    let adjustment: BudgetAdjustment

    if (isPriority) {
      const raised = budget.target + PRIORITY_BONUS_SETS
      weeklySets = Math.min(raised, budget.ceiling)
      adjustment = weeklySets < raised ? 'CAPPED' : 'RAISED'
    } else if (hasPriority) {
      weeklySets = Math.max(budget.floor, budget.target - DEPRIORITISED_PENALTY_SETS)
      adjustment = weeklySets < budget.target ? 'LOWERED' : 'UNCHANGED'
    } else {
      weeklySets = budget.target
      adjustment = 'UNCHANGED'
    }

    targets.set(muscle, { muscle, ...budget, weeklySets, isPriority, adjustment })
  }

  return targets
}
