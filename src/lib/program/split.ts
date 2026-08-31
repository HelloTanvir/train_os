import type { BudgetedMuscle } from '@/lib/validation/domain'
import { musclesTrainedBy } from './patterns'
import { dayTemplate, SPLIT_BY_DAYS, type DayTemplateKey, type SplitDefinition } from './templates'

export type DaysPerWeek = 3 | 4 | 5 | 6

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

/** Muscles a split touches but only on one day. §7.2 rules such a split out. */
export function undertrainedMuscles(days: readonly DayTemplateKey[]): BudgetedMuscle[] {
  return [...exposuresPerWeek(days)]
    .filter(([, exposures]) => exposures < MINIMUM_WEEKLY_EXPOSURES)
    .map(([muscle]) => muscle)
}

export const MINIMUM_WEEKLY_EXPOSURES = 2

/**
 * The split for a given number of training days.
 *
 * §7.2's invariant — every trained muscle gets at least two exposures a week — is a property
 * of the split's structure, so it is checked here on the full template. A later trim for
 * time can still cut a muscle back below that; that is a different problem with a different
 * answer, and the volume ledger reports it as a shortfall caused by time rather than
 * silently choosing a worse split.
 */
export function selectSplit(daysPerWeek: DaysPerWeek): SplitDefinition {
  const candidate = SPLIT_BY_DAYS[daysPerWeek]
  const undertrained = undertrainedMuscles(candidate.days)

  if (undertrained.length > 0) {
    throw new Error(
      `${candidate.name} trains ${undertrained.join(', ')} only once a week, which §7.2 rules out. ` +
        `Fix the day templates rather than shipping the split.`,
    )
  }

  return candidate
}
