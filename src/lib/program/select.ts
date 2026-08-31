import type { BudgetedMuscle, Equipment, MovementPattern } from '@/lib/validation/domain'
import type { CatalogueExercise } from './catalogue'
import { PATTERN_MUSCLES } from './patterns'

export interface SelectionState {
  /** Exercises already placed this week. Repeating one is a last resort, not a preference. */
  used: Set<string>
  /** Muscles that already have a long-length option somewhere in the week. */
  stretchCovered: Set<BudgetedMuscle>
}

export interface SelectionOptions {
  availableEquipment: ReadonlySet<Equipment>
  excludedIds: ReadonlySet<string>
  /** Short sessions cannot afford expensive lifts, so cheaper ones win ties. */
  preferLowFatigue: boolean
}

export function newSelectionState(): SelectionState {
  return { used: new Set(), stretchCovered: new Set() }
}

function eligible(
  exercise: CatalogueExercise,
  pattern: MovementPattern,
  options: SelectionOptions,
): boolean {
  return (
    exercise.movementPattern === pattern &&
    options.availableEquipment.has(exercise.equipment) &&
    !options.excludedIds.has(exercise.id)
  )
}

/**
 * Picks the exercise for one slot.
 *
 * The order of preference is the order the rules matter in:
 *
 * 1. Something not already in this week. Rotating exercises every session is the one
 *    pattern that clearly backfires — less practice per lift, lower loads, unreadable
 *    progression — but running the *same* lift in two slots of one week wastes a slot.
 *    Falls back to reuse only when the pool is genuinely exhausted, which is what a
 *    bodyweight-only gym looks like.
 * 2. A long-length option for a muscle that has none yet. §7.6 calls this a guarantee, so
 *    it outranks the fatigue preference even in a short session.
 * 3. Lower fatigue, when the session is short.
 * 4. Slug order, so the same constraints always produce the same program. A program that
 *    differs run to run cannot be reasoned about or tested.
 *
 * Returns null when the user's equipment cannot cover the pattern at all. The caller turns
 * that into a visible gap rather than a silent one.
 */
export function selectForPattern(
  pattern: MovementPattern,
  catalogue: readonly CatalogueExercise[],
  state: SelectionState,
  options: SelectionOptions,
): CatalogueExercise | null {
  const candidates = catalogue.filter((exercise) => eligible(exercise, pattern, options))
  if (candidates.length === 0) return null

  const unused = candidates.filter((exercise) => !state.used.has(exercise.id))
  const pool = unused.length > 0 ? unused : candidates

  const targetMuscle = PATTERN_MUSCLES[pattern].primary
  const stretchWanted = !state.stretchCovered.has(targetMuscle)

  const chosen = [...pool].sort((a, b) => {
    if (stretchWanted && a.isStretchBiased !== b.isStretchBiased) {
      return a.isStretchBiased ? -1 : 1
    }
    if (options.preferLowFatigue && a.fatigueCost !== b.fatigueCost) {
      return a.fatigueCost - b.fatigueCost
    }
    return a.slug < b.slug ? -1 : 1
  })[0]

  if (!chosen) return null

  state.used.add(chosen.id)
  if (chosen.isStretchBiased) state.stretchCovered.add(targetMuscle)

  return chosen
}
