import type { BudgetedMuscle, Experience, Plan } from '@/lib/validation/domain'
import type { AnchorReps } from './rep-range'
import { SPLIT_BY_DAYS, type SplitDefinition } from './templates'

type DaysPerWeek = keyof typeof SPLIT_BY_DAYS

export interface PlanDefinition {
  name: string
  /** What it is for, in one line. Shown where the plans are listed. */
  summary: string
  /** The week for each number of days the plan comes in. */
  splits: Partial<Record<DaysPerWeek, SplitDefinition>>
  /** Muscles the week is laid out around. They get a priority's target, and the rest pay for it. */
  focus: readonly BudgetedMuscle[]
  /** The reps its main lifts are trained in, when they are not the usual five to eight. */
  anchorReps?: AnchorReps
}

/**
 * The plans somebody can choose.
 *
 * A plan is a layout of the week, not a list of exercises. The engine still chooses the lifts, so a
 * plan fits the user's equipment, time, experience and sore joints. The layouts and their set counts
 * are product choices: studies support more sets for a muscle that should grow more, not these weeks.
 */
export const PLANS: Record<Plan, PlanDefinition> = {
  BALANCED: {
    name: 'Balanced',
    summary: 'Every muscle evenly. Right for most people.',
    splits: SPLIT_BY_DAYS,
    focus: [],
  },
  BIGGER_ARMS: {
    name: 'Bigger arms',
    summary: 'Arm work in all four workouts. The rest gets a little less.',
    splits: {
      4: {
        split: 'BIGGER_ARMS_4',
        name: 'Bigger arms',
        days: ['armsUpperA', 'armsLowerA', 'armsUpperB', 'armsLowerB'],
        rationale:
          'Your arms are trained in all four workouts, because more weekly sets build more muscle and one day can only hold so many. Everything else is still trained twice, with fewer sets than in Balanced.',
      },
    },
    focus: ['BICEPS', 'TRICEPS'],
  },
  LEGS_GLUTES: {
    name: 'Legs and glutes',
    summary: 'Leg work in three of four workouts. The upper body gets less.',
    splits: {
      4: {
        split: 'LEGS_GLUTES_4',
        name: 'Legs and glutes',
        days: ['glutesLowerA', 'glutesUpper', 'glutesLowerB', 'glutesFull'],
        rationale:
          'Legs and glutes are trained in three of the four workouts, which leaves room for more sets than two leg days hold. The upper body is trained twice, with fewer sets than in Balanced.',
      },
    },
    focus: ['QUADS', 'GLUTES'],
  },
  MAIN_LIFTS: {
    name: 'Main lift strength',
    summary: 'Heavy sets of 3 to 5 on the squat, bench, deadlift and overhead press.',
    splits: {
      4: {
        split: 'MAIN_LIFTS_4',
        name: 'Main lift strength',
        days: ['strengthSquat', 'strengthBench', 'strengthDeadlift', 'strengthPress'],
        rationale:
          'Each workout opens with one of the four lifts, fresh, for 3 to 5 heavy reps. Being strong at a heavy weight is partly practice with heavy weights. The smaller lifts keep every muscle trained twice.',
      },
    },
    focus: [],
    anchorReps: { repLow: 3, repHigh: 5 },
  },
}

/** The numbers of days a plan comes in, fewest first. */
export function daysOffered(plan: Plan): DaysPerWeek[] {
  return ([2, 3, 4, 5, 6] as const).filter((days) => PLANS[plan].splits[days])
}

/** Somebody in their first months grows on anything, so they start with every muscle alike. */
export const canChoosePlan = (plan: Plan, experience: Experience): boolean =>
  plan === 'BALANCED' || experience !== 'BEGINNER'

/** The muscles a block puts first: the plan's own, or the ones the user named. */
export function focusMuscles(choice: {
  plan: Plan
  priorityMuscles: readonly BudgetedMuscle[]
}): readonly BudgetedMuscle[] {
  const { focus } = PLANS[choice.plan]
  return focus.length > 0 ? focus : choice.priorityMuscles
}
