import type {
  Equipment,
  Experience,
  MovementPattern,
  Muscle,
  SlotRole,
} from '@/lib/validation/domain'
import type { CatalogueExercise } from './catalogue'
import type { Constraints } from './constraints'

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

/** Short rest between the lifts of a superset or triset; the full rest comes after the last. */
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

/** Three in a row feels harder than two, which is the last thing somebody's first months need. */
export const canChooseTrisets = (experience: Experience): boolean => experience !== 'BEGINNER'

/** A station somebody else can take while you are at the other two. */
const FIXED_STATIONS: readonly Equipment[] = ['BARBELL', 'MACHINE', 'CABLE']

/**
 * Whether three consecutive slots can be run as a triset.
 *
 * Every two of them have to work as a superset, so no muscle is asked for twice in a round. Only
 * the smallest lifts qualify, because effort climbs with each lift added. One fixed station at
 * most: nobody can hold three in a busy gym. Those last two are product choices.
 */
export function canTriset(slots: readonly PairableSlot[]): boolean {
  const [first, second, third] = slots
  if (!first || !second || !third) return false
  return (
    slots.every((slot) => slot.role === 'ISOLATION') &&
    slots.filter((slot) => FIXED_STATIONS.includes(slot.exercise.equipment)).length <= 1 &&
    canPair(first, second) &&
    canPair(second, third) &&
    canPair(first, third)
  )
}

const TRISET = 'triset-'

export const isTriset = (slot: Pick<PairableSlot, 'supersetGroup'>): boolean =>
  slot.supersetGroup?.startsWith(TRISET) ?? false

/** What the user decides about lifts done in turn. */
export type GroupingChoice = Pick<Constraints, 'supersets' | 'trisets' | 'experience'>

/**
 * Assigns superset groups in place, greedily, left to right. Trisets, when wanted, are placed first,
 * and supersets join what they leave.
 *
 * Greedy is correct here rather than merely convenient: the slot order encodes the session's
 * priority, so pairing the earliest eligible neighbours keeps the saving where the session
 * still has slots to lose.
 *
 * The choice is the user's. It is asked for here, and not by each caller, because every
 * change to a day's lifts ends in this function and any of them could pair lifts again.
 */
export function pairSupersets<T extends PairableSlot>(
  slots: T[],
  { supersets, trisets, experience }: GroupingChoice,
): T[] {
  for (const slot of slots) slot.supersetGroup = null
  if (!supersets) return slots

  if (trisets && canChooseTrisets(experience)) {
    slots.forEach((_, index) => {
      const three = slots.slice(index, index + 3)
      if (!canTriset(three)) return
      for (const slot of three) slot.supersetGroup = `${TRISET}${index}`
    })
  }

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
