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
  /** Lifts from the block before this one. A fresh lift wins, but one of these beats a repeat. */
  previousIds?: ReadonlySet<string>
  /** Lifts replaced because a joint hurt. Used only when the pattern has nothing else at all. */
  painfulIds?: ReadonlySet<string>
}

export function newSelectionState(): SelectionState {
  return { used: new Set(), stretchCovered: new Set() }
}

export function isEligible(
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
 *    Among those, something the previous block did not run, which is what rotates the
 *    accessories — unless only a lift from that block can meet the next rule.
 * 2. A long-length option for a muscle that has none yet. §7.6 calls this a guarantee, so
 *    it outranks the fatigue preference even in a short session.
 * 3. Lower fatigue, when the session is short.
 * 4. A curated lift over an imported one. An admin's own additions count as curated.
 * 5. Slug order, so the same constraints always produce the same program. A program that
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
  const eligible = catalogue.filter((exercise) => isEligible(exercise, pattern, options))
  if (eligible.length === 0) return null

  // Ahead of every rule below, including the stretch guarantee: pain overrides, never competes.
  const painless = eligible.filter((exercise) => !options.painfulIds?.has(exercise.id))
  const candidates = painless.length > 0 ? painless : eligible

  const unused = candidates.filter((exercise) => !state.used.has(exercise.id))
  const available = unused.length > 0 ? unused : candidates

  const targetMuscle = PATTERN_MUSCLES[pattern].primary
  const stretchWanted = !state.stretchCovered.has(targetMuscle)

  const fresh = available.filter((exercise) => !options.previousIds?.has(exercise.id))
  const isStretchLost =
    stretchWanted &&
    available.some((exercise) => exercise.isStretchBiased) &&
    !fresh.some((exercise) => exercise.isStretchBiased)
  const pool = fresh.length > 0 && !isStretchLost ? fresh : available

  const chosen = [...pool].sort((a, b) => {
    if (stretchWanted && a.isStretchBiased !== b.isStretchBiased) {
      return a.isStretchBiased ? -1 : 1
    }
    if (options.preferLowFatigue && a.fatigueCost !== b.fatigueCost) {
      return a.fatigueCost - b.fatigueCost
    }
    if ((a.source === 'IMPORTED') !== (b.source === 'IMPORTED')) {
      return a.source === 'IMPORTED' ? 1 : -1
    }
    return a.slug < b.slug ? -1 : 1
  })[0]

  if (!chosen) return null

  state.used.add(chosen.id)
  if (chosen.isStretchBiased) state.stretchCovered.add(targetMuscle)

  return chosen
}
