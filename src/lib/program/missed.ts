import { daysBetween } from './schedule'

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
}

/** Below this a gap is just life, and saying so is more useful than a warning. */
export const HARMLESS_MISSED_SESSIONS = 2
export const LONG_ABSENCE_DAYS = 14

/**
 * What to do about sessions that did not happen.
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
  /** Whether the block was built after that last session, which is all a rebuild could do. */
  isBlockNew: boolean
}): MissedSessionAdvice {
  const { consecutiveMissed, daysSinceLastSession, isWeekStarted, isBlockNew } = input

  if (daysSinceLastSession > LONG_ABSENCE_DAYS) {
    const weeksAway = Math.floor(daysSinceLastSession / 7)
    return {
      kind: 'REBUILD',
      title: `You have been away ${weeksAway} weeks`,
      explanation: `Your old weights may feel heavier than they were, so each lift starts about ${loadReductionFor(daysSinceLastSession)}% lighter the first time you do it. After that it climbs as usual.${isBlockNew ? '' : ' Carry on below, or build a new plan to start again from week one.'}`,
      choices: isBlockNew ? ['SHIFT'] : ['SHIFT', 'REBUILD'],
      defaultChoice: 'SHIFT',
    }
  }

  // An untouched week is already a clean start. Offering to restart it would drop every day in
  // it, and the gap that triggers this advice would still be there to offer the week after.
  if (consecutiveMissed >= 3 && !isWeekStarted) {
    return {
      kind: 'RESTART_WEEK',
      title: `${consecutiveMissed} workouts missed in a row`,
      explanation: 'Your next workout is the first of a new week. Just start it.',
      choices: ['SHIFT'],
      defaultChoice: 'SHIFT',
    }
  }

  if (consecutiveMissed >= 3) {
    return {
      kind: 'RESTART_WEEK',
      title: `${consecutiveMissed} workouts missed in a row`,
      explanation:
        'You can carry on with the workout below, or leave the rest of this week and start the next one fresh. Do not squeeze the missed ones in.',
      choices: ['RESTART', 'SHIFT'],
      defaultChoice: 'RESTART',
    }
  }

  if (consecutiveMissed >= 1) {
    return {
      kind: 'SINGLE',
      title:
        consecutiveMissed === 1
          ? 'You missed a workout'
          : `You missed ${consecutiveMissed} workouts`,
      explanation:
        'Nothing measurable is lost. Strength holds well past a week, so just carry on with the workout below.',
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
 * Per cent to take off the bar after a break. Strength comes back far faster than it was built,
 * so these are starting points to climb out of, not a reset. A product choice: studies of trained
 * athletes see strength hold for about three weeks, and say less about anyone else.
 */
export function loadReductionFor(daysAway: number): number {
  if (daysAway <= LONG_ABSENCE_DAYS) return 0
  if (daysAway <= 28) return 10
  if (daysAway <= 56) return 15
  return 20
}

/** The longest stretch without training, in whole days, from the first of these dates to `until`. */
export function longestBreak(trained: readonly Date[], until: Date): number {
  const dates = [...trained, until].sort((a, b) => a.getTime() - b.getTime())
  return Math.max(
    0,
    ...dates.slice(1).map((date, index) => daysBetween(dates[index] ?? date, date)),
  )
}
