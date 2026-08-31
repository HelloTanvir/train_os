/**
 * A set counts fully toward the muscle it directly trains and half toward each muscle it
 * only assists. Counting them as equal is the single easiest way to make a volume model
 * wrong: it would show a push day as covering the triceps twice over.
 */
export const SECONDARY_SET_FRACTION = 0.5

/** Tonnage: the number the session summary shows. Pass working sets only. */
export function volumeLoad(sets: readonly { weight: number; reps: number }[]): number {
  return sets.reduce((total, set) => total + set.weight * set.reps, 0)
}
