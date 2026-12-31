import type { TrendPoint } from './trends'

export interface ChartSeries {
  exerciseId: string
  name: string
  /** Whether this lift moves the whole body, and whether the weight of it is known. */
  bodyWeight?: 'COUNTED' | 'UNKNOWN' | undefined
  points: { date: string; e1rm: number }[]
}

/**
 * The lifts with enough sessions to draw a line through.
 *
 * Kept out of the chart's own file, which is a client component: the server page calls this, and
 * a function exported from a client file cannot be called on the server.
 */
export function toSeries(
  exercises: (Omit<ChartSeries, 'points'> & { points: TrendPoint[] })[],
): ChartSeries[] {
  return exercises
    .filter((exercise) => exercise.points.length >= 2)
    .map((exercise) => ({
      exerciseId: exercise.exerciseId,
      name: exercise.name,
      bodyWeight: exercise.bodyWeight,
      points: exercise.points.map((point) => ({
        date: point.date.toISOString(),
        e1rm: point.topSetE1rm,
      })),
    }))
}
