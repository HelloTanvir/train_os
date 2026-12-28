import { BUDGETED_MUSCLES, type BudgetedMuscle } from '@/lib/validation/domain'
import { SECONDARY_SET_FRACTION } from '@/lib/training/volume'
import type { WeeklyTarget } from './budget'
import {
  directSets,
  MAX_DIRECT_SETS_PER_MUSCLE_PER_SESSION,
  MAX_SETS_PER_SLOT,
  type ComposedDay,
  type ComposedSlot,
} from './compose'
import { countWeeklySets } from './ledger'
import { estimateSessionSeconds } from './time'

/**
 * Adds sets to accessories until each muscle reaches its goal or the week has no room.
 *
 * One set at a time, always to the muscle furthest from its goal, so what little time there is
 * gets shared out. Anchors never change: the block's progression is measured on them.
 *
 * Runs after the clock has cut what does not fit. It only spends time that is left over, so it
 * can never be the reason a lift is dropped.
 */
export function addSetsWhereTimeAllows(
  days: readonly ComposedDay[],
  goals: ReadonlyMap<BudgetedMuscle, number>,
  targets: ReadonlyMap<BudgetedMuscle, WeeklyTarget>,
  sessionMinutes: number,
): number {
  let added = 0
  while (addOneSet(days, goals, targets, sessionMinutes * 60)) added += 1
  return added
}

function addOneSet(
  days: readonly ComposedDay[],
  goals: ReadonlyMap<BudgetedMuscle, number>,
  targets: ReadonlyMap<BudgetedMuscle, WeeklyTarget>,
  budgetSeconds: number,
): boolean {
  const totals = weeklyTotals(days)
  const gap = (muscle: BudgetedMuscle) => (goals.get(muscle) ?? 0) - (totals.get(muscle) ?? 0)
  const short = BUDGETED_MUSCLES.filter((muscle) => gap(muscle) >= 1).sort(
    (a, b) => gap(b) - gap(a),
  )

  // An assisting muscle gets half of every set too, and may already be near its own ceiling.
  const overloadsAnother = (slot: ComposedSlot) =>
    slot.exercise.secondaryMuscles.some((muscle) => {
      const ceiling = targets.get(muscle as BudgetedMuscle)?.ceiling
      const total = totals.get(muscle as BudgetedMuscle)
      return (
        ceiling !== undefined && total !== undefined && total + SECONDARY_SET_FRACTION > ceiling
      )
    })

  for (const muscle of short) {
    const candidates = days
      .filter((day) => directSets(day, muscle) < MAX_DIRECT_SETS_PER_MUSCLE_PER_SESSION)
      .flatMap((day) => day.slots.map((slot) => ({ day, slot })))
      .filter(
        ({ slot }) =>
          slot.exercise.primaryMuscle === muscle &&
          slot.role !== 'ANCHOR' &&
          slot.targetSets < MAX_SETS_PER_SLOT &&
          !overloadsAnother(slot),
      )
      .sort((a, b) => a.slot.targetSets - b.slot.targetSets)

    for (const { day, slot } of candidates) {
      slot.targetSets += 1
      if (estimateSessionSeconds(day.slots) <= budgetSeconds) return true
      slot.targetSets -= 1
    }
  }

  return false
}

function weeklyTotals(days: readonly ComposedDay[]): Map<BudgetedMuscle, number> {
  return new Map(
    [...countWeeklySets(days)].map(([muscle, { direct, fractional }]) => [
      muscle,
      direct + fractional,
    ]),
  )
}
