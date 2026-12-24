export type MissedSessionKind = 'NONE' | 'SINGLE' | 'RESTART_WEEK' | 'REBUILD'

export type MissedSessionChoice = 'SHIFT' | 'DROP' | 'DO_TODAY' | 'RESTART' | 'REBUILD'

export interface MissedSessionAdvice {
  kind: MissedSessionKind
  /** Headline, in the user's terms. */
  title: string
  /** Why this is or is not a problem. The reassurance is the point when it is not. */
  explanation: string
  choices: MissedSessionChoice[]
  defaultChoice: MissedSessionChoice
  /** Per cent to cut starting loads by, for a rebuild after a long break. */
  loadReductionPercent?: number
}

/** Below this a gap is just life, and saying so is more useful than a warning. */
export const HARMLESS_MISSED_SESSIONS = 2
export const LONG_ABSENCE_DAYS = 14

/**
 * §7.11. What to do about sessions that did not happen.
 *
 * The one thing this must never do is suggest doubling up to catch up. A missed session is
 * not a debt: one costs nothing measurable, and strength holds well past a week. Stacking
 * two sessions to make the numbers look right buys a worse week than the one that was
 * missed.
 */
export function adviseOnMissedSessions(input: {
  consecutiveMissed: number
  daysSinceLastSession: number
  /** Whether any day of the week the next session belongs to is already trained or dropped. */
  isWeekStarted: boolean
}): MissedSessionAdvice {
  const { consecutiveMissed, daysSinceLastSession, isWeekStarted } = input

  if (daysSinceLastSession > LONG_ABSENCE_DAYS) {
    const weeksAway = Math.floor(daysSinceLastSession / 7)
    return {
      kind: 'REBUILD',
      title: `You have been away ${weeksAway} weeks`,
      explanation:
        'Long enough that the old loads will feel heavier than the numbers suggest. The next block starts lighter and climbs back within a couple of weeks — going straight back to where you left off is how people get hurt returning.',
      choices: ['REBUILD'],
      defaultChoice: 'REBUILD',
      loadReductionPercent: loadReductionFor(daysSinceLastSession),
    }
  }

  // An untouched week is already a clean start. Offering to restart it would drop every day in
  // it, and the gap that triggers this advice would still be there to offer the week after.
  if (consecutiveMissed >= 3 && !isWeekStarted) {
    return {
      kind: 'RESTART_WEEK',
      title: `${consecutiveMissed} sessions missed in a row`,
      explanation:
        'Your next session opens a new week, so there is nothing to tidy up. Start it from the first day and keep the order intact.',
      choices: ['SHIFT'],
      defaultChoice: 'SHIFT',
    }
  }

  if (consecutiveMissed >= 3) {
    return {
      kind: 'RESTART_WEEK',
      title: `${consecutiveMissed} sessions missed in a row`,
      explanation:
        'Enough that the week no longer hangs together. Restarting it puts the days back in order rather than leaving you with three sessions crammed into two days.',
      choices: ['RESTART', 'SHIFT'],
      defaultChoice: 'RESTART',
    }
  }

  if (consecutiveMissed >= 1) {
    return {
      kind: 'SINGLE',
      title:
        consecutiveMissed === 1
          ? 'You missed a session'
          : `You missed ${consecutiveMissed} sessions`,
      explanation:
        'Nothing measurable is lost — strength holds well past a week. The cheapest fix is to shift the week forward and keep the order intact.',
      choices: ['SHIFT', 'DROP', 'DO_TODAY'],
      defaultChoice: 'SHIFT',
    }
  }

  return {
    kind: 'NONE',
    title: 'On track',
    explanation: 'Nothing missed.',
    choices: [],
    defaultChoice: 'SHIFT',
  }
}

/**
 * How much to take off the bar after a break. Strength comes back far faster than it was
 * built, so these are starting points to climb out of, not a reset.
 */
function loadReductionFor(daysAway: number): number {
  if (daysAway <= 28) return 10
  if (daysAway <= 56) return 15
  return 20
}
