import { BUDGETED_MUSCLES, type BudgetedMuscle } from '@/lib/validation/domain'
import { SECONDARY_SET_FRACTION } from '@/lib/training/volume'
import type { WeeklyTarget } from './budget'
import {
  directSets,
  MAX_DIRECT_SETS_PER_MUSCLE_PER_SESSION,
  MAX_SETS_PER_SLOT,
  MIN_SETS_PER_SLOT,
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
): void {
  while (addOneSet(days, goals, targets, sessionMinutes * 60)) {
    // Each pass adds one set.
  }
}

function addOneSet(
  days: readonly ComposedDay[],
  goals: ReadonlyMap<BudgetedMuscle, number>,
  targets: ReadonlyMap<BudgetedMuscle, WeeklyTarget>,
  budgetSeconds: number,
): boolean {
  for (const { day, slot } of slotsWithRoom(days, goals, targets)) {
    slot.targetSets += 1
    if (estimateSessionSeconds(day.slots) <= budgetSeconds) return true
    slot.targetSets -= 1
  }

  return false
}

/**
 * Takes accessory sets off a muscle, from the slot with the most to spare, isolation first.
 *
 * Stops at the muscle's weekly floor, and never takes a slot below what makes it worth setting up.
 */
export function removeSets(
  days: readonly ComposedDay[],
  muscle: BudgetedMuscle,
  count: number,
  floor: number,
): void {
  const slots = days
    .flatMap((day) => day.slots)
    .filter((slot) => slot.role !== 'ANCHOR' && slot.exercise.primaryMuscle === muscle)

  for (let left = count; left > 0; left -= 1) {
    const [slot] = slots
      .filter((entry) => entry.targetSets > MIN_SETS_PER_SLOT)
      .sort(
        (a, b) =>
          b.targetSets - a.targetSets ||
          Number(b.role === 'ISOLATION') - Number(a.role === 'ISOLATION'),
      )
    if (!slot || (weeklyTotals(days).get(muscle) ?? 0) - 1 < floor) return
    slot.targetSets -= 1
  }
}

/**
 * Pays for the priority muscles with sets from everything else, one for one.
 *
 * A muscle gives up accessory sets only while it stays at its own lowered target, so when nobody
 * can pay, a priority set is added only if the session has time for it anyway. Where the day is
 * full the payment has to come from that day, because it is the time that is needed.
 */
export function tradeSetsForPriorities(
  days: readonly ComposedDay[],
  targets: ReadonlyMap<BudgetedMuscle, WeeklyTarget>,
  sessionMinutes: number,
): void {
  const goals = new Map(
    [...targets.values()]
      .filter((target) => target.isPriority)
      .map((target) => [target.muscle, target.weeklySets]),
  )
  while (tradeOneSet(days, goals, targets, sessionMinutes * 60)) {
    // Each pass moves one set.
  }
}

function tradeOneSet(
  days: readonly ComposedDay[],
  goals: ReadonlyMap<BudgetedMuscle, number>,
  targets: ReadonlyMap<BudgetedMuscle, WeeklyTarget>,
  budgetSeconds: number,
): boolean {
  const payers = slotsThatCanPay(days, targets)

  for (const { day, slot } of slotsWithRoom(days, goals, targets)) {
    slot.targetSets += 1

    if (estimateSessionSeconds(day.slots) <= budgetSeconds) {
      const payer = payers[0]
      if (payer) payer.targetSets -= 1
      return true
    }

    for (const payer of payers.filter((candidate) => day.slots.includes(candidate))) {
      payer.targetSets -= 1
      if (estimateSessionSeconds(day.slots) <= budgetSeconds) return true
      payer.targetSets += 1
    }

    slot.targetSets -= 1
  }

  return false
}

/** Accessories that could take one more set, for the muscle furthest from its goal first. */
function slotsWithRoom(
  days: readonly ComposedDay[],
  goals: ReadonlyMap<BudgetedMuscle, number>,
  targets: ReadonlyMap<BudgetedMuscle, WeeklyTarget>,
): { day: ComposedDay; slot: ComposedSlot }[] {
  const totals = weeklyTotals(days)
  const gap = (muscle: BudgetedMuscle) => (goals.get(muscle) ?? 0) - (totals.get(muscle) ?? 0)

  // An assisting muscle gets half of every set too, and may already be near its own ceiling.
  const overloadsAnother = (slot: ComposedSlot) =>
    slot.exercise.secondaryMuscles.some((muscle) => {
      const ceiling = targets.get(muscle as BudgetedMuscle)?.ceiling
      const total = totals.get(muscle as BudgetedMuscle)
      return (
        ceiling !== undefined && total !== undefined && total + SECONDARY_SET_FRACTION > ceiling
      )
    })

  return BUDGETED_MUSCLES.filter((muscle) => gap(muscle) >= 1)
    .sort((a, b) => gap(b) - gap(a))
    .flatMap((muscle) =>
      days
        .filter((day) => directSets(day, muscle) < MAX_DIRECT_SETS_PER_MUSCLE_PER_SESSION)
        .flatMap((day) => day.slots.map((slot) => ({ day, slot })))
        .filter(
          ({ slot }) =>
            slot.exercise.primaryMuscle === muscle &&
            slot.role !== 'ANCHOR' &&
            slot.targetSets < MAX_SETS_PER_SLOT &&
            !overloadsAnother(slot),
        )
        .sort((a, b) => a.slot.targetSets - b.slot.targetSets),
    )
}

/** Accessories whose muscle can lose a set, the one with the most to spare first. */
function slotsThatCanPay(
  days: readonly ComposedDay[],
  targets: ReadonlyMap<BudgetedMuscle, WeeklyTarget>,
): ComposedSlot[] {
  const totals = weeklyTotals(days)
  const spare = (slot: ComposedSlot) => {
    const muscle = slot.exercise.primaryMuscle as BudgetedMuscle
    return (totals.get(muscle) ?? 0) - (targets.get(muscle)?.weeklySets ?? Infinity)
  }
  const isPriority = (muscle: string) => targets.get(muscle as BudgetedMuscle)?.isPriority ?? false

  return days
    .flatMap((day) => day.slots)
    .filter(
      (slot) =>
        slot.role !== 'ANCHOR' &&
        slot.targetSets > MIN_SETS_PER_SLOT &&
        spare(slot) >= 1 &&
        // A press that assists a priority muscle would be paying it with its own sets.
        ![slot.exercise.primaryMuscle, ...slot.exercise.secondaryMuscles].some(isPriority),
    )
    .sort((a, b) => spare(b) - spare(a) || b.targetSets - a.targetSets)
}

/** Weekly sets per muscle, assisted sets included. */
export function weeklyTotals(days: readonly ComposedDay[]): Map<BudgetedMuscle, number> {
  return new Map(
    [...countWeeklySets(days)].map(([muscle, { direct, fractional }]) => [
      muscle,
      direct + fractional,
    ]),
  )
}
