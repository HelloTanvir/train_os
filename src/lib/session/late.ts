/** Past this, a workout was left open or is being logged late, and its length says nothing. */
export const LONGEST_WORKOUT_MINUTES = 300

/** A late workout starts at noon of its day, so it is about twelve hours old when first opened. */
const LATE_MINUTES = 11 * 60

/** A week is as far back as anyone remembers their sets. A product choice, not a finding. */
const DAYS_BACK = 7

/** Whether a workout is being written down long after it was done. */
export function isLoggedLate(minutesSinceStart: number | null): boolean {
  return minutesSinceStart !== null && minutesSinceStart >= LATE_MINUTES
}

/**
 * The days a forgotten workout can be logged for, newest first, as noon where the phone is.
 *
 * Only days after the last workout, because weights are worked out from the workouts in order, and
 * only since the plan was built. Today is not one of them: that is the Start button.
 */
export function daysToLog(
  now: Date,
  { lastWorkout, planBuilt }: { lastWorkout?: Date | undefined; planBuilt: Date },
): Date[] {
  return Array.from({ length: DAYS_BACK }, (_, index) => {
    const day = new Date(now)
    day.setDate(now.getDate() - index - 1)
    day.setHours(12, 0, 0, 0)
    return day
  }).filter(
    (day) =>
      (!lastWorkout || startOfDay(day) > startOfDay(lastWorkout)) &&
      startOfDay(day) >= startOfDay(planBuilt),
  )
}

function startOfDay(date: Date): number {
  return new Date(date).setHours(0, 0, 0, 0)
}
