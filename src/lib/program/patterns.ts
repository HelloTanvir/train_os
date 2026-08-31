import type { BudgetedMuscle, MovementPattern, SlotRole } from '@/lib/validation/domain'

/**
 * What a movement pattern trains, as the planner models it.
 *
 * Slots are patterns, not exercises, so planning has to happen before anything is selected.
 * This is the model it plans against. Once real exercises are chosen the volume ledger
 * recomputes from their actual muscles — plan with the map, report with reality — which is
 * why a mismatch between the two shows up as a shortfall the user can see rather than as a
 * silent lie.
 *
 * HINGE is the one genuinely ambiguous pattern: a Romanian deadlift is hamstrings, a
 * conventional deadlift is back, a hip thrust is glutes. Modelled as hamstrings-first
 * because that is what the pattern is in the templates for.
 */
export const PATTERN_MUSCLES: Record<
  MovementPattern,
  { primary: BudgetedMuscle; secondary: readonly BudgetedMuscle[] }
> = {
  HORIZONTAL_PRESS: { primary: 'CHEST', secondary: ['TRICEPS', 'FRONT_DELT'] },
  INCLINE_PRESS: { primary: 'CHEST', secondary: ['FRONT_DELT', 'TRICEPS'] },
  VERTICAL_PRESS: { primary: 'FRONT_DELT', secondary: ['TRICEPS'] },
  HORIZONTAL_PULL: { primary: 'BACK', secondary: ['BICEPS', 'REAR_DELT'] },
  VERTICAL_PULL: { primary: 'BACK', secondary: ['BICEPS', 'REAR_DELT'] },
  LATERAL_RAISE: { primary: 'SIDE_DELT', secondary: [] },
  REAR_DELT: { primary: 'REAR_DELT', secondary: [] },
  TRICEPS_PRESS: { primary: 'TRICEPS', secondary: [] },
  TRICEPS_STRETCH: { primary: 'TRICEPS', secondary: [] },
  CURL: { primary: 'BICEPS', secondary: [] },
  CURL_STRETCH: { primary: 'BICEPS', secondary: [] },
  SQUAT: { primary: 'QUADS', secondary: ['GLUTES'] },
  HINGE: { primary: 'HAMSTRINGS', secondary: ['GLUTES', 'BACK'] },
  LUNGE: { primary: 'QUADS', secondary: ['GLUTES'] },
  KNEE_EXTENSION: { primary: 'QUADS', secondary: [] },
  KNEE_FLEXION: { primary: 'HAMSTRINGS', secondary: [] },
  CALF: { primary: 'CALVES', secondary: [] },
  ABS: { primary: 'ABS', secondary: [] },
}

/**
 * Patterns that load the target muscle at long length. §7.6 requires at least one of these
 * per muscle across the week where one exists, because training a muscle stretched is where
 * the growth stimulus is largest per unit of fatigue.
 */
export const STRETCH_BIASED_PATTERNS = [
  'TRICEPS_STRETCH',
  'CURL_STRETCH',
  'HINGE',
  'KNEE_FLEXION',
  'INCLINE_PRESS',
] as const satisfies readonly MovementPattern[]

/**
 * §7.6's weekly pattern coverage. A program missing any of these is missing a movement the
 * user needs, however well the set totals add up.
 */
export const REQUIRED_WEEKLY_PATTERNS = [
  'HORIZONTAL_PRESS',
  'VERTICAL_PRESS',
  'HORIZONTAL_PULL',
  'VERTICAL_PULL',
  'HINGE',
  'SQUAT',
  'LATERAL_RAISE',
  'CALF',
  'ABS',
] as const satisfies readonly MovementPattern[]

/** §7.4's prescription per role. Sets, reps and rest all follow from what the slot is for. */
export const ROLE_PRESCRIPTION: Record<
  SlotRole,
  { sets: number; repLow: number; repHigh: number; restSeconds: number }
> = {
  ANCHOR: { sets: 4, repLow: 5, repHigh: 8, restSeconds: 180 },
  SECONDARY: { sets: 3, repLow: 8, repHigh: 12, restSeconds: 120 },
  ISOLATION: { sets: 3, repLow: 12, repHigh: 15, restSeconds: 75 },
}

/** Every muscle a pattern gives meaningful stimulus to, primary and secondary alike. */
export function musclesTrainedBy(pattern: MovementPattern): BudgetedMuscle[] {
  const { primary, secondary } = PATTERN_MUSCLES[pattern]
  return [primary, ...secondary]
}
