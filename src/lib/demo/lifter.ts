import type { ProgressionVerdict, WeekPrescription } from '@/lib/program/progression'
import { loadForReps } from '@/lib/training/e1rm'
import { loadIncrement, roundDownToIncrement } from '@/lib/training/load'
import type { Equipment, MovementPattern } from '@/lib/validation/domain'

/**
 * The made-up person behind the sample history: someone of about 80 kg who has trained for a
 * couple of years. Every number here is invented to look ordinary. None of it is evidence about
 * training, and nothing outside the demo reads it.
 */
type Loaded = 'BARBELL' | 'DUMBBELL' | 'MACHINE' | 'CABLE'

/** Estimated one-rep max in kilograms at the start. A dumbbell is the weight of one. */
const START_MAX: Record<MovementPattern, Record<Loaded, number>> = {
  HORIZONTAL_PRESS: { BARBELL: 92, DUMBBELL: 36, MACHINE: 95, CABLE: 32 },
  INCLINE_PRESS: { BARBELL: 78, DUMBBELL: 31, MACHINE: 80, CABLE: 27 },
  VERTICAL_PRESS: { BARBELL: 58, DUMBBELL: 25, MACHINE: 65, CABLE: 25 },
  HORIZONTAL_PULL: { BARBELL: 85, DUMBBELL: 40, MACHINE: 90, CABLE: 82 },
  VERTICAL_PULL: { BARBELL: 80, DUMBBELL: 36, MACHINE: 85, CABLE: 80 },
  LATERAL_RAISE: { BARBELL: 30, DUMBBELL: 19, MACHINE: 50, CABLE: 18 },
  REAR_DELT: { BARBELL: 35, DUMBBELL: 15, MACHINE: 58, CABLE: 20 },
  TRICEPS_PRESS: { BARBELL: 75, DUMBBELL: 18, MACHINE: 65, CABLE: 42 },
  TRICEPS_STRETCH: { BARBELL: 45, DUMBBELL: 30, MACHINE: 50, CABLE: 36 },
  CURL: { BARBELL: 45, DUMBBELL: 19, MACHINE: 48, CABLE: 42 },
  CURL_STRETCH: { BARBELL: 40, DUMBBELL: 16, MACHINE: 42, CABLE: 20 },
  SQUAT: { BARBELL: 125, DUMBBELL: 42, MACHINE: 210, CABLE: 60 },
  HINGE: { BARBELL: 140, DUMBBELL: 46, MACHINE: 130, CABLE: 75 },
  LUNGE: { BARBELL: 80, DUMBBELL: 30, MACHINE: 90, CABLE: 35 },
  KNEE_EXTENSION: { BARBELL: 70, DUMBBELL: 30, MACHINE: 88, CABLE: 35 },
  KNEE_FLEXION: { BARBELL: 60, DUMBBELL: 25, MACHINE: 72, CABLE: 30 },
  CALF: { BARBELL: 130, DUMBBELL: 45, MACHINE: 140, CABLE: 60 },
  ABS: { BARBELL: 40, DUMBBELL: 25, MACHINE: 62, CABLE: 55 },
}

const WEEKLY_GAIN = 0.012
/** Reps lost to each set already done. */
const FATIGUE_PER_SET = 0.6
const BODYWEIGHT_REPS = 13

export interface SampleLift {
  movementPattern: MovementPattern
  equipment: Equipment
  repRangeLow: number
  repRangeHigh: number
  sets: number
}

function isLoaded(equipment: Equipment): equipment is Loaded {
  return ['BARBELL', 'DUMBBELL', 'MACHINE', 'CABLE'].includes(equipment)
}

/** One lift of one workout, done the way the week asks, after `weeksTrained` weeks. */
export function performLift(
  lift: SampleLift,
  week: WeekPrescription,
  weeksTrained: number,
  /** What Ledger suggested, or null the first time the lift comes up. */
  suggestion: Pick<ProgressionVerdict, 'nextWeight'> | null,
  lastWeight: number,
): { weight: number; reps: number; rir: number }[] {
  const { movementPattern, equipment, repRangeLow, repRangeHigh, sets } = lift
  const growth = 1 + WEEKLY_GAIN * weeksTrained
  const max = isLoaded(equipment) ? START_MAX[movementPattern][equipment] * growth : 0
  const firstWeight = () => {
    const increment = loadIncrement(equipment, 'KG')
    // A couple of reps above the bottom of the range, so the later sets stay inside it.
    const load = loadForReps(max, { reps: repRangeLow + 2, rir: week.rirHigh })
    return Math.max(roundDownToIncrement(load, increment), increment)
  }
  const weight = max === 0 ? 0 : suggestion ? (suggestion.nextWeight ?? lastWeight) : firstWeight()
  const freshReps = weight > 0 ? (max / weight - 1) * 30 : BODYWEIGHT_REPS * growth

  return Array.from({ length: sets }, (_, index) => {
    const possible = Math.max(1, Math.floor(freshReps - index * FATIGUE_PER_SET))
    const reps = Math.min(Math.max(possible - week.rirHigh, 1), repRangeHigh)
    return { weight, reps, rir: Math.min(possible - reps, 5) }
  })
}
