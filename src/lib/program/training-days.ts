/** Weekdays as `Date.getDay` numbers them, in the order a week is read. */
export const WEEKDAYS = [1, 2, 3, 4, 5, 6, 0] as const

const NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

export function weekdayName(day: number): string {
  return NAMES[day] ?? ''
}

/** `Mon`, for where seven have to share a row. */
export function shortWeekday(day: number): string {
  return weekdayName(day).slice(0, 3)
}

/** The chosen days in the order of the week, whatever order they were picked in. */
export function inWeekOrder(days: readonly number[]): number[] {
  return WEEKDAYS.filter((day) => days.includes(day))
}

/** The first training day after today. Undefined when no days were chosen. */
export function trainingDayAfter(days: readonly number[], today: Date): number | undefined {
  return [1, 2, 3, 4, 5, 6, 7]
    .map((ahead) => (today.getDay() + ahead) % 7)
    .find((day) => days.includes(day))
}

/** Whether two training days touch, Sunday and Monday included. */
export function hasBackToBackDays(days: readonly number[]): boolean {
  return days.some((day) => days.includes((day + 1) % 7))
}

/**
 * Training days that went by without a workout, on the clock of whoever asks.
 *
 * As forgiving as the rate in `missedSessionCount`: a workout done a day late or a day early was
 * not missed, so yesterday never counts, and nor does the day after a workout on a day off.
 */
export function missedTrainingDays(days: readonly number[], lastWorkout: Date, now: Date): number {
  const firstDue = atMidnight(lastWorkout, days.includes(lastWorkout.getDay()) ? 1 : 2)
  const yesterday = atMidnight(now, -1)

  let missed = 0
  for (let date = firstDue; date < yesterday; date = atMidnight(date, 1)) {
    if (days.includes(date.getDay())) missed += 1
  }
  return missed
}

/** By the calendar and not by 24 hours, because a day the clocks change is not 24 hours long. */
function atMidnight(date: Date, daysAhead: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + daysAhead)
}
