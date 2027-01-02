import type { BudgetedMuscle, MovementPattern, Plan } from '@/lib/validation/domain'
import { PLANS } from './plans'
import { musclesTrainedBy, REQUIRED_WEEKLY_PATTERNS } from './patterns'
import { dayTemplate, type DayTemplateKey, type SplitDefinition } from './templates'

export type DaysPerWeek = 2 | 3 | 4 | 5 | 6

/** How many separate days in the week give a muscle meaningful stimulus. */
export function exposuresPerWeek(days: readonly DayTemplateKey[]): Map<BudgetedMuscle, number> {
  const counts = new Map<BudgetedMuscle, number>()

  for (const key of days) {
    const trainedToday = new Set<BudgetedMuscle>()
    for (const slot of dayTemplate(key).slots) {
      for (const muscle of musclesTrainedBy(slot.pattern)) trainedToday.add(muscle)
    }
    for (const muscle of trainedToday) counts.set(muscle, (counts.get(muscle) ?? 0) + 1)
  }

  return counts
}

/** Muscles a split touches but only on one day. Such a split is refused. */
export function undertrainedMuscles(days: readonly DayTemplateKey[]): BudgetedMuscle[] {
  return [...exposuresPerWeek(days)]
    .filter(([, exposures]) => exposures < MINIMUM_WEEKLY_EXPOSURES)
    .map(([muscle]) => muscle)
}

export const MINIMUM_WEEKLY_EXPOSURES = 2

/**
 * Required weekly patterns that a split's own templates do not contain.
 *
 * The two-exposure invariant does not imply this and cannot substitute for it: the five-day
 * split used to pair two squat-led leg days, which left the week with no hip hinge at all
 * while every muscle still cleared two exposures — hamstrings through knee flexion, glutes
 * through squats and lunges. The volume ledger then reported the resulting shortfall as
 * caused by the calendar, when in fact the slot had never been in the template.
 */
export function missingRequiredPatterns(days: readonly DayTemplateKey[]): MovementPattern[] {
  const present = new Set(days.flatMap((key) => dayTemplate(key).slots.map((slot) => slot.pattern)))
  return REQUIRED_WEEKLY_PATTERNS.filter((pattern) => !present.has(pattern))
}

/**
 * A plan's split for a given number of training days.
 *
 * The two-exposure invariant — every trained muscle gets at least two exposures a week — is a property
 * of the split's structure, so it is checked here on the full template. A later trim for
 * time can still cut a muscle back below that; that is a different problem with a different
 * answer, and the volume ledger reports it as a shortfall caused by time rather than
 * silently choosing a worse split.
 */
export function selectSplit(daysPerWeek: DaysPerWeek, plan: Plan = 'BALANCED'): SplitDefinition {
  const candidate = PLANS[plan].splits[daysPerWeek]
  if (!candidate) throw new Error(`${PLANS[plan].name} has no ${daysPerWeek}-day week.`)

  const undertrained = undertrainedMuscles(candidate.days)

  if (undertrained.length > 0) {
    throw new Error(
      `${candidate.name} trains ${undertrained.join(', ')} only once a week; every muscle needs two exposures. ` +
        `Fix the day templates rather than shipping the split.`,
    )
  }

  const missing = missingRequiredPatterns(candidate.days)
  if (missing.length > 0) {
    throw new Error(
      `${candidate.name} contains no ${missing.join(', ')}, which every week must include. ` +
        `Fix the day templates rather than shipping the split.`,
    )
  }

  return candidate
}
