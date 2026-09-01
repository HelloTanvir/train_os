export interface ScheduleDay {
  programDayId: string
  dayIndex: number
}

/**
 * One day of one week, identified by its position rather than by its row id.
 *
 * A mid-block change writes a new frozen program and every ProgramDay gets a new id, so id
 * would forget everything already trained this week the moment a user swapped an accessory.
 * Position is stable across a rewrite; the id is not.
 */
export interface DayOccurrence {
  dayIndex: number
  weekIndex: number
}

export interface ScheduledSession {
  programDayId: string
  dayIndex: number
  weekIndex: number
}

export interface ScheduleInput {
  days: readonly ScheduleDay[]
  weeks: number
  currentWeek: number
  /** Sessions actually finished. */
  completed: readonly DayOccurrence[]
  /** Days the user chose to drop rather than shift. */
  skipped: readonly DayOccurrence[]
}

/**
 * Which session is next.
 *
 * Derived from what has been logged rather than from a calendar, which is what makes
 * §7.11's "shift the week forward" cost nothing to implement: shifting is simply not doing
 * anything, because the next day is always the next unfinished one. Dropping a day has to
 * be recorded, which is what SkippedDay is for — otherwise the derivation offers it again
 * every time.
 *
 * Returns null when the block is finished.
 */
export function nextScheduledSession(input: ScheduleInput): ScheduledSession | null {
  const done = new Set(occurrenceKeys(input.completed))
  const dropped = new Set(occurrenceKeys(input.skipped))
  const ordered = [...input.days].sort((a, b) => a.dayIndex - b.dayIndex)

  for (let weekIndex = input.currentWeek; weekIndex <= input.weeks; weekIndex += 1) {
    for (const day of ordered) {
      const key = `${day.dayIndex}:${weekIndex}`
      if (done.has(key) || dropped.has(key)) continue
      return { programDayId: day.programDayId, dayIndex: day.dayIndex, weekIndex }
    }
  }

  return null
}

function occurrenceKeys(occurrences: readonly DayOccurrence[]): string[] {
  return occurrences.map((entry) => `${entry.dayIndex}:${entry.weekIndex}`)
}

/**
 * How many sessions the user has drifted behind by.
 *
 * A rate, not a calendar: training four days a week means a session roughly every one and
 * three-quarter days, and the gap is measured against that. Deliberately forgiving at the
 * short end — being a day late is not a missed session, and telling someone it is teaches
 * them to ignore the app.
 */
export function missedSessionCount(input: {
  daysSinceLastSession: number
  daysPerWeek: number
}): number {
  if (input.daysPerWeek <= 0) return 0
  const interval = 7 / input.daysPerWeek
  return Math.max(0, Math.floor(input.daysSinceLastSession / interval) - 1)
}

/** Whole days between two instants, floored — a session logged this morning is zero days ago. */
export function daysBetween(from: Date, to: Date): number {
  const millisecondsPerDay = 24 * 60 * 60 * 1000
  return Math.max(0, Math.floor((to.getTime() - from.getTime()) / millisecondsPerDay))
}
