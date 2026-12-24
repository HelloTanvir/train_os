import { describe, expect, it } from 'vitest'
import { adviseOnMissedSessions } from './missed'

const advise = (consecutiveMissed: number, daysSinceLastSession: number, isWeekStarted = true) =>
  adviseOnMissedSessions({ consecutiveMissed, daysSinceLastSession, isWeekStarted })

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

  it('rebuilds instead of resuming', () => {
    expect(advice.kind).toBe('REBUILD')
    expect(advice.choices).toEqual(['REBUILD'])
  })

  it('starts lighter and says why', () => {
    expect(advice.loadReductionPercent).toBe(10)
    expect(advice.explanation).toContain('heavier than the numbers suggest')
  })

  it('takes more off after a longer break, up to a limit', () => {
    expect(advise(20, 40).loadReductionPercent).toBe(15)
    expect(advise(40, 120).loadReductionPercent).toBe(20)
    expect(advise(200, 900).loadReductionPercent).toBe(20)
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
