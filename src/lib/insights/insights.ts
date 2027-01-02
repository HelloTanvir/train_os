import { humanise } from '@/lib/format'
import type { ProgramReport } from '@/lib/validation/program-report'
import { analyseTrend, type TrendPoint } from './trends'

export type InsightTone = 'warn' | 'ok' | 'neutral'

export interface Insight {
  id: string
  tone: InsightTone
  title: string
  detail: string
}

export interface InsightInput {
  exercises: { exerciseId: string; name: string; points: TrendPoint[] }[]
  report: ProgramReport | null
  currentWeek: number
  totalWeeks: number
}

/**
 * What changed, in the order the user should care about it.
 *
 * Drift before stall before shortfall before praise: the things that need a decision come
 * first, and the thing that needs nothing done comes last. A screen that opens with good
 * news teaches people to stop reading it.
 */
export function buildInsights(input: InsightInput): Insight[] {
  const insights: Insight[] = []

  for (const exercise of input.exercises) {
    const trend = analyseTrend(exercise.points)

    if (trend.verdict === 'RIR_DRIFT') {
      insights.push({
        id: `drift-${exercise.exerciseId}`,
        tone: 'warn',
        title: `${exercise.name} has stalled`,
        detail: `Same estimated max across ${trend.points.length} sessions, while your sets got harder by about ${formatReps(trend.effortIncrease)} more than the plan asks. Stop with the reps left each workout tells you. Your next block keeps this lift, so if it is still stuck after the easy week, open it in the library and tap “Never give me this lift” to get a similar one.`,
      })
    } else if (trend.verdict === 'FALLING') {
      insights.push({
        id: `falling-${exercise.exerciseId}`,
        tone: 'warn',
        title: `${exercise.name} is going backwards`,
        detail: `Estimated max down ${Math.abs(Math.round(trend.change * 100))}% over the last ${trend.points.length} sessions. That is usually accumulated fatigue rather than lost strength; the easy week is what fixes it.`,
      })
    }
  }

  for (const shortfall of input.report?.ledger.shortfalls ?? []) {
    insights.push({
      id: `shortfall-${shortfall.muscle}`,
      tone: 'neutral',
      title: `${humanise(shortfall.muscle)} is under target`,
      detail: `${shortfall.explanation} ${shortfall.options[0] ?? ''}`.trim(),
    })
  }

  const weeksToDeload = input.totalWeeks - input.currentWeek
  if (weeksToDeload > 0) {
    insights.push({
      id: 'deload-ahead',
      tone: 'neutral',
      title:
        weeksToDeload === 1 ? 'Next week is an easy one' : `Easy week in ${weeksToDeload} weeks`,
      detail:
        'Half the sets for a week, and weights stay exactly where they are. Keeping the weight on the bar is what makes the reset work rather than costing you the block.',
    })
  }

  for (const exercise of input.exercises) {
    if (analyseTrend(exercise.points).verdict !== 'CLIMBING') continue
    insights.push({
      id: `climbing-${exercise.exerciseId}`,
      tone: 'ok',
      title: `${exercise.name} is climbing`,
      detail: 'Estimated max up steadily across the block. Leave it alone, it is working.',
    })
  }

  return insights
}

function formatReps(reps: number): string {
  const rounded = Number(reps.toFixed(1))
  return `${rounded} ${rounded === 1 ? 'rep' : 'reps'}`
}
