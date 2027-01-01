import type { MovementPattern, Muscle } from '@/lib/validation/domain'
import type { CatalogueExercise } from './catalogue'
import type { SlotRole } from '@/lib/validation/domain'

/**
 * Patterns grouped by what they ask of the same joints and tissue. Pairing two exercises
 * with similar biomechanics reduces volume load on the second one, so a pair has to cross
 * families as well as avoid sharing a muscle.
 */
const PATTERN_FAMILY: Record<MovementPattern, string> = {
  HORIZONTAL_PRESS: 'press-horizontal',
  INCLINE_PRESS: 'press-horizontal',
  VERTICAL_PRESS: 'press-vertical',
  HORIZONTAL_PULL: 'pull-horizontal',
  VERTICAL_PULL: 'pull-vertical',
  LATERAL_RAISE: 'delt-raise',
  REAR_DELT: 'delt-raise',
  TRICEPS_PRESS: 'triceps',
  TRICEPS_STRETCH: 'triceps',
  CURL: 'biceps',
  CURL_STRETCH: 'biceps',
  SQUAT: 'knee-dominant',
  LUNGE: 'knee-dominant',
  KNEE_EXTENSION: 'knee-dominant',
  HINGE: 'hip-dominant',
  KNEE_FLEXION: 'hamstring',
  CALF: 'calf',
  ABS: 'core',
}

/** Short rest between the two halves of a pair; the full rest comes after the pair. */
export const SUPERSET_TRANSITION_SECONDS = 45

export interface PairableSlot {
  role: SlotRole
  exercise: CatalogueExercise
  supersetGroup: string | null
}

function musclesOf(exercise: CatalogueExercise): Set<Muscle> {
  return new Set<Muscle>([exercise.primaryMuscle, ...exercise.secondaryMuscles])
}

function shareAMuscle(a: CatalogueExercise, b: CatalogueExercise): boolean {
  const first = musclesOf(a)
  return [...musclesOf(b)].some((muscle) => first.has(muscle))
}

/**
 * Whether two consecutive slots can be run as a pair.
 *
 * Agonist–antagonist and unrelated pairings hold up: they cut session time without
 * reducing volume, activation or long-term adaptation. Pairing two exercises that compete
 * for the same tissue does reduce volume load, so both the shared-muscle and the
 * shared-family checks are hard rules.
 *
 * Anchors are never paired. A superset raises perceived exertion and muscle damage, and the
 * anchor is the lift whose load progression the whole block is measured by — the last place
 * to add a confound.
 */
export function canPair(first: PairableSlot, second: PairableSlot): boolean {
  if (first.role === 'ANCHOR' || second.role === 'ANCHOR') return false
  if (first.supersetGroup !== null || second.supersetGroup !== null) return false
  if (shareAMuscle(first.exercise, second.exercise)) return false
  return (
    PATTERN_FAMILY[first.exercise.movementPattern] !==
    PATTERN_FAMILY[second.exercise.movementPattern]
  )
}

/**
 * Assigns superset groups in place, greedily, left to right.
 *
 * Greedy is correct here rather than merely convenient: the slot order encodes the session's
 * priority, so pairing the earliest eligible neighbours keeps the saving where the session
 * still has slots to lose.
 *
 * `isAllowed` is the user's choice. It is asked for here, and not by each caller, because every
 * change to a day's lifts ends in this function and any of them could pair lifts again.
 */
export function pairSupersets<T extends PairableSlot>(slots: T[], isAllowed: boolean): T[] {
  for (const slot of slots) slot.supersetGroup = null
  if (!isAllowed) return slots

  for (let index = 0; index < slots.length - 1; index += 1) {
    const first = slots[index]
    const second = slots[index + 1]
    if (!first || !second) continue

    if (canPair(first, second)) {
      const group = `pair-${index}`
      first.supersetGroup = group
      second.supersetGroup = group
      index += 1
    }
  }

  return slots
}
