import { describe, expect, it } from 'vitest'
import { adviseOnMissedSessions, loadReductionFor, longestBreak } from './missed'

const advise = (
  consecutiveMissed: number,
  daysSinceLastSession: number,
  isWeekStarted = true,
  isBlockNew = false,
) => adviseOnMissedSessions({ consecutiveMissed, daysSinceLastSession, isWeekStarted, isBlockNew })

describe('nothing missed', () => {
  it('says so and offers nothing', () => {
    expect(advise(0, 2)).toMatchObject({ kind: 'NONE', choices: [] })
  })
})

describe('one missed session', () => {
  const advice = advise(1, 3)

  it('offers shift, drop or do it today, defaulting to shift', () => {
    expect(advice.choices).toEqual(['SHIFT', 'DROP', 'DO_TODAY'])
    expect(advice.defaultChoice).toBe('SHIFT')
  })

  it('reassures rather than warns', () => {
    expect(advice.explanation).toContain('Nothing measurable is lost')
  })
})

describe('three in a row', () => {
  const advice = advise(3, 8)

  it('offers to restart the week', () => {
    expect(advice.kind).toBe('RESTART_WEEK')
    expect(advice.defaultChoice).toBe('RESTART')
  })
})

describe('three in a row, with the next week untouched', () => {
  const advice = advise(3, 8, false)

  it('does not offer to drop a week nobody has started', () => {
    expect(advice.choices).toEqual(['SHIFT'])
    expect(advice.defaultChoice).toBe('SHIFT')
  })
})

describe('more than two weeks away', () => {
  const advice = advise(6, 21)

  it('carries on, and offers a new plan', () => {
    expect(advice.kind).toBe('REBUILD')
    expect(advice.choices).toEqual(['SHIFT', 'REBUILD'])
    expect(advice.defaultChoice).toBe('SHIFT')
  })

  it('stops offering one once it is built', () => {
    const rebuilt = advise(6, 21, false, true)
    expect(rebuilt.choices).toEqual(['SHIFT'])
    expect(rebuilt.explanation).not.toContain('build a new plan')
  })

  it('says how much lighter the lifts start', () => {
    expect(advice.explanation).toContain('about 10% lighter')
  })

  it('takes more off after a longer break, up to a limit', () => {
    expect([14, 15, 28, 29, 56, 57, 900].map(loadReductionFor)).toEqual([0, 10, 10, 15, 15, 20, 20])
  })

  it('outranks the consecutive-miss rule', () => {
    expect(advise(3, 30).kind).toBe('REBUILD')
  })
})

describe('what it never says', () => {
  it.each([
    [1, 3, true],
    [3, 8, true],
    [3, 8, false],
    [6, 21, true],
  ])('never suggests doubling up to catch up (%i missed, %i days, started %s)', (...given) => {
    const advice = advise(...given)
    const text = `${advice.title} ${advice.explanation}`.toLowerCase()
    expect(text).not.toMatch(/catch up|double up|make up for/)
  })
})

describe('the longest break', () => {
  const day = (date: number) => new Date(Date.UTC(2026, 0, date))

  it('is the widest gap between workouts, the one still open included', () => {
    expect(longestBreak([day(1), day(3), day(23)], day(25))).toBe(20)
    expect(longestBreak([day(1), day(3)], day(31))).toBe(28)
  })

  it('is short for a lift left out while training went on', () => {
    const dates = Array.from({ length: 10 }, (_, index) => day(1 + index * 4))
    expect(longestBreak(dates, day(39))).toBe(4)
  })

  it('does not mind the order, or having nothing to go on', () => {
    expect(longestBreak([day(23), day(1)], day(24))).toBe(22)
    expect(longestBreak([], day(24))).toBe(0)
  })
})
