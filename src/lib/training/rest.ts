/** Resting less than this may cost some growth, so no set earns a shorter rest. */
export const MIN_REST_SECONDS = 60

const STEP_SECONDS = 15

/**
 * How long to rest after a set that left this many reps, given the rest the plan has for the lift.
 *
 * That fatigue climbs as a set nears failure is measured. These sizes are product choices. The
 * weight has no rule of its own: the plan already rests heavy lifts longest, and a weight that is
 * heavy today leaves fewer reps.
 */
export function restForEffort(plannedSeconds: number, repsLeft: number): number {
  const seconds = plannedSeconds * effortFactor(repsLeft)
  return Math.max(Math.round(seconds / STEP_SECONDS) * STEP_SECONDS, MIN_REST_SECONDS)
}

function effortFactor(repsLeft: number): number {
  if (repsLeft <= 0) return 4 / 3
  if (repsLeft === 1) return 7 / 6
  return repsLeft <= 3 ? 1 : 5 / 6
}
