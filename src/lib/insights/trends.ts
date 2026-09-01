/** One session's showing on one exercise, newest last. */
export interface TrendPoint {
  sessionId: string
  date: Date
  /** Estimated max from the session's best working set. */
  topSetE1rm: number
  /** Mean reps in reserve across the working sets — how hard the session actually was. */
  averageRir: number
}

/** Sessions needed before any of this means anything. Two points is a line, not a trend. */
export const MINIMUM_POINTS = 3

/** Within this band, an estimated max has not moved — it has wobbled. */
export const FLAT_BAND = 0.015

/** A rise this size over the window is progress rather than noise. */
export const CLIMBING_THRESHOLD = 0.02

/** Effort climbing by this much while the load does not is the signal that matters. */
export const RIR_DRIFT_THRESHOLD = 1

export type TrendVerdict = 'CLIMBING' | 'STALLED' | 'RIR_DRIFT' | 'FALLING' | 'TOO_EARLY'

export interface TrendAnalysis {
  verdict: TrendVerdict
  /** Fractional change in estimated max across the window. */
  change: number
  /** Positive means the user is leaving fewer reps in reserve than they were. */
  effortIncrease: number
  points: TrendPoint[]
}

/**
 * Reads an exercise's recent history.
 *
 * The distinction worth having is between a stall and a drift. A stall is an estimated max
 * that has not moved. A drift is an estimated max that has not moved *while the sets got
 * harder* — the same numbers bought at a higher price, which is the earliest honest signal
 * that a lift needs a change rather than more patience. Reporting both as "stalled" would
 * hide the one that is actually informative.
 */
export function analyseTrend(points: readonly TrendPoint[], window = 4): TrendAnalysis {
  const recent = points.slice(-window)

  if (recent.length < MINIMUM_POINTS) {
    return { verdict: 'TOO_EARLY', change: 0, effortIncrease: 0, points: [...recent] }
  }

  const first = recent[0]
  const last = recent[recent.length - 1]
  if (!first || !last || first.topSetE1rm <= 0) {
    return { verdict: 'TOO_EARLY', change: 0, effortIncrease: 0, points: [...recent] }
  }

  const change = (last.topSetE1rm - first.topSetE1rm) / first.topSetE1rm
  const effortIncrease = first.averageRir - last.averageRir

  if (change >= CLIMBING_THRESHOLD) {
    return { verdict: 'CLIMBING', change, effortIncrease, points: [...recent] }
  }
  if (change <= -CLIMBING_THRESHOLD) {
    return { verdict: 'FALLING', change, effortIncrease, points: [...recent] }
  }
  if (Math.abs(change) <= FLAT_BAND && effortIncrease >= RIR_DRIFT_THRESHOLD) {
    return { verdict: 'RIR_DRIFT', change, effortIncrease, points: [...recent] }
  }

  return { verdict: 'STALLED', change, effortIncrease, points: [...recent] }
}
