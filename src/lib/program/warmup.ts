import { loadIncrement, roundToIncrement } from '@/lib/training/load'
import type { Equipment, Muscle, SlotRole, Unit } from '@/lib/validation/domain'
import { hasStartingLoad } from './starting-load'

interface WarmupStep {
  /** Of the working weight. */
  share: number
  reps: number
}

/** How much warming up a lift needs. Null for none. */
export type WarmupRamp = 'FIRST_MAIN' | 'LATER_MAIN' | 'SECONDARY' | null

/**
 * That a heavy lift gets lighter sets of itself first, and that later lifts need fewer, follows
 * the reviews on time-efficient training. The exact shares and reps are a product choice.
 */
const STEPS: Record<NonNullable<WarmupRamp>, readonly WarmupStep[]> = {
  FIRST_MAIN: [
    { share: 0.5, reps: 8 },
    { share: 0.7, reps: 4 },
    { share: 0.85, reps: 2 },
  ],
  LATER_MAIN: [
    { share: 0.6, reps: 5 },
    { share: 0.8, reps: 2 },
  ],
  SECONDARY: [{ share: 0.6, reps: 6 }],
}

interface WarmableSlot {
  role: SlotRole
  exercise: {
    equipment: Equipment
    primaryMuscle: Muscle
    secondaryMuscles: readonly Muscle[]
  }
}

/**
 * Which ramp each lift of a day gets, in the order the day is done.
 *
 * A secondary lift needs one only when nothing before it has worked its target muscle. Bodyweight
 * and band lifts get none: there is no weight to take a share of.
 */
export function warmupRamps(slots: readonly WarmableSlot[]): WarmupRamp[] {
  const worked = new Set<Muscle>()
  let mainLifts = 0

  return slots.map(({ role, exercise }) => {
    const fresh = !worked.has(exercise.primaryMuscle)
    worked.add(exercise.primaryMuscle)
    for (const muscle of exercise.secondaryMuscles) worked.add(muscle)

    if (!hasStartingLoad(exercise.equipment)) return null
    if (role === 'ANCHOR') {
      mainLifts += 1
      return mainLifts === 1 ? 'FIRST_MAIN' : 'LATER_MAIN'
    }
    return role === 'SECONDARY' && fresh ? 'SECONDARY' : null
  })
}

export interface WarmupSet {
  weight: number
  reps: number
}

/**
 * The warm-up sets for a working weight, each heavier than the one before and lighter than the
 * work. A light lift gets fewer, because rounding makes its steps meet.
 */
export function warmupSets(
  ramp: WarmupRamp,
  workingWeight: number,
  { equipment, unit, bar }: { equipment: Equipment; unit: Unit; bar: number },
): WarmupSet[] {
  if (!ramp) return []

  const increment = loadIncrement(equipment, unit)
  const lightest = equipment === 'BARBELL' ? bar : increment
  const sets: WarmupSet[] = []

  for (const { share, reps } of STEPS[ramp]) {
    const weight = Math.max(roundToIncrement(workingWeight * share, increment), lightest)
    if (weight < workingWeight && weight > (sets.at(-1)?.weight ?? 0)) sets.push({ weight, reps })
  }
  return sets
}
