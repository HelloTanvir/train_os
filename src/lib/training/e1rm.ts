export interface WorkingSet {
  weight: number
  reps: number
  /** Reps in reserve. 0 means the set went to failure. */
  rir: number
}

const EPLEY_DIVISOR = 30

/**
 * Reps the set would have reached had it gone to failure. This is what makes 8 reps at
 * 3 RIR comparable with 8 reps at 0 RIR, which is the whole point of logging RIR.
 */
export function effectiveReps({ reps, rir }: WorkingSet): number {
  return reps + rir
}

/**
 * Epley, applied to effective reps.
 *
 * Epley drifts high above roughly twelve reps-to-failure, so the number on an isolation
 * set is an overestimate in absolute terms. It is not clamped, because clamping would make
 * two genuinely different 15-rep sets score identically and the stall detector in
 * `lib/insights` would then report a stall that never happened. What matters here is that
 * the score rises strictly with both load and reps, which it does everywhere.
 */
export function estimateOneRepMax(set: WorkingSet): number {
  if (set.weight <= 0) return 0
  return set.weight * (1 + effectiveReps(set) / EPLEY_DIVISOR)
}

/** The load that would allow this many reps at this RIR: `estimateOneRepMax` run backwards. */
export function loadForReps(oneRepMax: number, target: { reps: number; rir: number }): number {
  return oneRepMax / (1 + (target.reps + target.rir) / EPLEY_DIVISOR)
}

/**
 * Ranks two sets of the *same* exercise by the strength they demonstrate. Negative when
 * `a` is the weaker set.
 *
 * Unloaded sets (hanging leg raises, unweighted dips) have no estimated max, so they are
 * ranked against each other on effective reps. A loaded set always outranks an unloaded
 * one, which keeps the ordering sane on the session where a user first straps a plate on.
 */
export function compareSetStrength(a: WorkingSet, b: WorkingSet): number {
  if (a.weight > 0 || b.weight > 0) {
    return estimateOneRepMax(a) - estimateOneRepMax(b)
  }
  return effectiveReps(a) - effectiveReps(b)
}

export function isPersonalRecord(candidate: WorkingSet, previousBest: WorkingSet): boolean {
  return compareSetStrength(candidate, previousBest) > 0
}
