import type { BudgetedMuscle } from '@/lib/validation/domain'
import type { CatalogueExercise, SwapCandidate } from './catalogue'
import type { SlotRole } from '@/lib/validation/domain'
import {
  MAX_DIRECT_SETS_PER_MUSCLE_PER_SESSION,
  MAX_SETS_PER_SLOT,
  MIN_SETS_PER_SLOT,
} from './compose'

/**
 * The minimum a slot must expose to be adjustable: everything this module actually reads,
 * and nothing more. Constraining to the full ComposedSlot would force every caller to select
 * columns the adjustment does not look at.
 */
export interface AdjustableSlot {
  order: number
  role: SlotRole
  targetSets: number
  exercise: { primaryMuscle: string }
}

/** What the frozen plan becomes once this week's adjustments are applied to it. */
export type AdjustedSlot<S extends AdjustableSlot = AdjustableSlot> = S & {
  /** What the program says, before autoregulation. Shown alongside so the change is visible. */
  plannedSets: number
}

/**
 * Applies §7.9's per-muscle set deltas to a day.
 *
 * Returns a new set of slots rather than mutating: the program itself is frozen, and the
 * whole reason adjustments live in their own table is so the planned number and the adapted
 * number are both still readable. Overwriting one with the other would throw away exactly
 * what the insights view exists to show.
 *
 * Anchors are never adjusted. Their set count is the constant that makes the block's load
 * progression comparable week to week.
 */
export function applyVolumeAdjustments<S extends AdjustableSlot>(
  day: { slots: readonly S[] },
  deltas: ReadonlyMap<BudgetedMuscle, number>,
): AdjustedSlot<S>[] {
  const slots: AdjustedSlot<S>[] = day.slots.map((slot) => ({
    ...slot,
    plannedSets: slot.targetSets,
  }))

  for (const [muscle, delta] of deltas) {
    if (delta === 0) continue

    const affected = slots
      .filter((slot) => slot.exercise.primaryMuscle === muscle && slot.role !== 'ANCHOR')
      .sort((a, b) => (a.role === b.role ? a.order - b.order : a.role === 'ISOLATION' ? -1 : 1))

    let remaining = Math.abs(delta)

    for (const slot of affected) {
      while (remaining > 0) {
        if (delta > 0) {
          const wouldExceedSlot = slot.targetSets >= MAX_SETS_PER_SLOT
          const wouldExceedSession =
            directSets(slots, muscle) >= MAX_DIRECT_SETS_PER_MUSCLE_PER_SESSION
          if (wouldExceedSlot || wouldExceedSession) break
          slot.targetSets += 1
        } else {
          if (slot.targetSets <= MIN_SETS_PER_SLOT) break
          slot.targetSets -= 1
        }
        remaining -= 1
      }
      if (remaining === 0) break
    }
  }

  return slots
}

function directSets(
  slots: readonly { exercise: { primaryMuscle: string }; targetSets: number }[],
  muscle: BudgetedMuscle,
): number {
  return slots
    .filter((slot) => slot.exercise.primaryMuscle === muscle)
    .reduce((total, slot) => total + slot.targetSets, 0)
}

/** What choosing a replacement for a slot depends on. */
export interface SwappableSlot {
  repRangeLow: number
  repRangeHigh: number
  exercise: CatalogueExercise
}

/**
 * A gentler exercise for the same slot, for when §7.9 reports real joint pain.
 *
 * Same movement pattern, *same target muscle*, lower fatigue cost, and not the one that hurt.
 *
 * The muscle requirement is not obvious and matters more than the rest. HINGE alone spans a
 * Romanian deadlift (hamstrings), a conventional deadlift (back) and a back extension
 * (glutes), so matching on pattern only turned a sore-kneed lifter's four hamstring sets into
 * four glute sets — while the carried-over ledger went on reporting hamstrings at target. A
 * swap for joint pain is meant to change how a muscle is trained, not which one.
 *
 * It steps down to the nearest cheaper level that has a lift, not to the cheapest, so a bench
 * press becomes a dumbbell press and only a second report makes it a machine press. The lift
 * must be one that is trained in the slot's rep range: the slot keeps its 5–8, and a flye is
 * not something to load for five.
 *
 * Fatigue is not joint stress, and the library records only the first. This finds a lift that
 * asks less of the user overall; it cannot promise one that spares the joint that hurt.
 *
 * Returns null when there is nothing gentler, which is honest: the alternative is swapping
 * for the sake of swapping and calling it a fix.
 */
export function findLowerFatigueVariant(
  slot: SwappableSlot,
  catalogue: readonly SwapCandidate[],
  availableEquipment: ReadonlySet<CatalogueExercise['equipment']>,
): SwapCandidate | null {
  const current = slot.exercise
  const gentler = catalogue
    .filter(
      (candidate) =>
        candidate.id !== current.id &&
        candidate.movementPattern === current.movementPattern &&
        candidate.primaryMuscle === current.primaryMuscle &&
        candidate.fatigueCost < current.fatigueCost &&
        candidate.defaultRepLow <= slot.repRangeHigh &&
        candidate.defaultRepHigh >= slot.repRangeLow &&
        availableEquipment.has(candidate.equipment),
    )
    .sort(
      (a, b) =>
        b.fatigueCost - a.fatigueCost ||
        // Cost ties are common, and slug order alone put a bodyweight squat ahead of a hack
        // squat: a lift that cannot be loaded for the slot goes last, then an uncurated one.
        Number(a.equipment === 'BODYWEIGHT') - Number(b.equipment === 'BODYWEIGHT') ||
        Number(a.source === 'IMPORTED') - Number(b.source === 'IMPORTED') ||
        repRangeGap(a, slot) - repRangeGap(b, slot) ||
        (a.slug < b.slug ? -1 : 1),
    )

  return gentler[0] ?? null
}

/** How far a lift's usual rep range sits from the one the slot prescribes. */
function repRangeGap(candidate: SwapCandidate, slot: SwappableSlot): number {
  return (
    Math.abs(candidate.defaultRepLow - slot.repRangeLow) +
    Math.abs(candidate.defaultRepHigh - slot.repRangeHigh)
  )
}

/** What joint pain does to one anchor. `to` is null when nothing gentler exists. */
export interface AnchorSwap {
  /** The slot's position in the day. */
  order: number
  from: CatalogueExercise
  to: CatalogueExercise | null
}

/**
 * Every anchor on a day, with the gentler lift that would replace it.
 *
 * The finish sheet shows this and the server applies it, so the sheet cannot promise a swap
 * the server then finds it has no lift for.
 */
export function planAnchorSwaps(
  slots: readonly (SwappableSlot & { order: number; role: SlotRole })[],
  catalogue: readonly SwapCandidate[],
  availableEquipment: ReadonlySet<CatalogueExercise['equipment']>,
): AnchorSwap[] {
  return slots
    .filter((slot) => slot.role === 'ANCHOR')
    .map((slot) => ({
      order: slot.order,
      from: slot.exercise,
      to: findLowerFatigueVariant(slot, catalogue, availableEquipment),
    }))
}
