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
  /** The earliest week that may be offered, from `Program.currentWeek`. A deload raises it. */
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

/** The schedule's view of a stored program and what has been done in it. */
export function scheduleFor(
  program: {
    days: readonly { id: string; dayIndex: number }[]
    weeks: number
    currentWeek: number
  },
  progress: Pick<ScheduleInput, 'completed' | 'skipped'>,
): ScheduleInput {
  return {
    days: program.days.map((day) => ({ programDayId: day.id, dayIndex: day.dayIndex })),
    weeks: program.weeks,
    currentWeek: program.currentWeek,
    completed: progress.completed,
    skipped: progress.skipped,
  }
}

/**
 * The week the user is in: the one their next session belongs to, or the last once the block
 * is finished.
 *
 * Derived for the same reason the next session is. `Program.currentWeek` only records how far
 * a block has been jumped ahead, so reading it as "the week we are in" shows week 1 for ever.
 */
export function trainingWeek(input: ScheduleInput): number {
  return nextScheduledSession(input)?.weekIndex ?? input.weeks
}

/** Whether any day of that week has been trained or dropped. */
export function isWeekStarted(input: ScheduleInput, weekIndex: number): boolean {
  return [...input.completed, ...input.skipped].some((entry) => entry.weekIndex === weekIndex)
}

/**
 * Whether the block has gone past a workout: something after it has been trained or dropped.
 *
 * Deleting a workout that is behind the user must not bring its day back. The next session is the
 * first unfinished one, so a week-two day would be offered in the middle of week five.
 */
export function hasMovedPast(
  workout: DayOccurrence,
  { completed, skipped }: Pick<ScheduleInput, 'completed' | 'skipped'>,
): boolean {
  return [...completed, ...skipped].some(
    (entry) =>
      entry.weekIndex > workout.weekIndex ||
      (entry.weekIndex === workout.weekIndex && entry.dayIndex > workout.dayIndex),
  )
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
