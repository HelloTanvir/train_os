import { describe, expect, it } from 'vitest'
import { daysBetween, missedSessionCount, nextScheduledSession } from './schedule'

const days = [
  { programDayId: 'upperA', dayIndex: 0 },
  { programDayId: 'lowerA', dayIndex: 1 },
  { programDayId: 'upperB', dayIndex: 2 },
  { programDayId: 'lowerB', dayIndex: 3 },
]

const schedule = (overrides: Partial<Parameters<typeof nextScheduledSession>[0]> = {}) =>
  nextScheduledSession({ days, weeks: 6, currentWeek: 1, completed: [], skipped: [], ...overrides })

describe('nextScheduledSession', () => {
  it('starts at the first day of the current week', () => {
    expect(schedule()).toEqual({ programDayId: 'upperA', dayIndex: 0, weekIndex: 1 })
  })

  it('moves on once a day is done', () => {
    expect(schedule({ completed: [{ programDayId: 'upperA', weekIndex: 1 }] })).toEqual({
      programDayId: 'lowerA',
      dayIndex: 1,
      weekIndex: 1,
    })
  })

  it('rolls into the next week when the current one is finished', () => {
    const completed = days.map((day) => ({ programDayId: day.programDayId, weekIndex: 1 }))
    expect(schedule({ completed })).toEqual({
      programDayId: 'upperA',
      dayIndex: 0,
      weekIndex: 2,
    })
  })

  it('offers a dropped day no second time', () => {
    expect(schedule({ skipped: [{ programDayId: 'upperA', weekIndex: 1 }] })).toEqual({
      programDayId: 'lowerA',
      dayIndex: 1,
      weekIndex: 1,
    })
  })

  it('goes back for a day skipped in order, not out of it', () => {
    // Doing Lower A first leaves Upper A still outstanding, and it comes next.
    expect(schedule({ completed: [{ programDayId: 'lowerA', weekIndex: 1 }] })).toEqual({
      programDayId: 'upperA',
      dayIndex: 0,
      weekIndex: 1,
    })
  })

  it('returns null when the block is finished', () => {
    const completed = [1, 2, 3, 4, 5, 6].flatMap((weekIndex) =>
      days.map((day) => ({ programDayId: day.programDayId, weekIndex })),
    )
    expect(schedule({ completed })).toBeNull()
  })

  it('never offers a week the block has already moved past', () => {
    const result = schedule({ currentWeek: 3, completed: [] })
    expect(result?.weekIndex).toBe(3)
  })
})

describe('missedSessionCount', () => {
  it('forgives being a day late', () => {
    expect(missedSessionCount({ daysSinceLastSession: 1, daysPerWeek: 4 })).toBe(0)
    expect(missedSessionCount({ daysSinceLastSession: 2, daysPerWeek: 4 })).toBe(0)
  })

  it('counts one missed session after roughly two intervals', () => {
    expect(missedSessionCount({ daysSinceLastSession: 4, daysPerWeek: 4 })).toBe(1)
  })

  it('scales with how often the user trains', () => {
    expect(missedSessionCount({ daysSinceLastSession: 7, daysPerWeek: 6 })).toBe(5)
    expect(missedSessionCount({ daysSinceLastSession: 7, daysPerWeek: 3 })).toBe(2)
  })

  it('is never negative', () => {
    expect(missedSessionCount({ daysSinceLastSession: 0, daysPerWeek: 4 })).toBe(0)
  })

  it('copes with a nonsense day count instead of dividing by zero', () => {
    expect(missedSessionCount({ daysSinceLastSession: 10, daysPerWeek: 0 })).toBe(0)
  })
})

describe('daysBetween', () => {
  it('counts whole days only', () => {
    const morning = new Date('2026-09-01T08:00:00Z')
    const evening = new Date('2026-09-01T22:00:00Z')
    expect(daysBetween(morning, evening)).toBe(0)
    expect(daysBetween(morning, new Date('2026-09-03T09:00:00Z'))).toBe(2)
  })

  it('never goes negative on a clock that moved backwards', () => {
    expect(daysBetween(new Date('2026-09-05T00:00:00Z'), new Date('2026-09-01T00:00:00Z'))).toBe(0)
  })
})
