import { describe, expect, it } from 'vitest'
import {
  daysBetween,
  isWeekStarted,
  missedSessionCount,
  nextScheduledSession,
  trainingWeek,
  type ScheduleInput,
} from './schedule'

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
    expect(schedule({ completed: [{ dayIndex: 0, weekIndex: 1 }] })).toEqual({
      programDayId: 'lowerA',
      dayIndex: 1,
      weekIndex: 1,
    })
  })

  it('rolls into the next week when the current one is finished', () => {
    const completed = days.map((day) => ({ dayIndex: day.dayIndex, weekIndex: 1 }))
    expect(schedule({ completed })).toEqual({
      programDayId: 'upperA',
      dayIndex: 0,
      weekIndex: 2,
    })
  })

  it('offers a dropped day no second time', () => {
    expect(schedule({ skipped: [{ dayIndex: 0, weekIndex: 1 }] })).toEqual({
      programDayId: 'lowerA',
      dayIndex: 1,
      weekIndex: 1,
    })
  })

  it('goes back for a day skipped in order, not out of it', () => {
    // Doing Lower A first leaves Upper A still outstanding, and it comes next.
    expect(schedule({ completed: [{ dayIndex: 1, weekIndex: 1 }] })).toEqual({
      programDayId: 'upperA',
      dayIndex: 0,
      weekIndex: 1,
    })
  })

  it('returns null when the block is finished', () => {
    const completed = [1, 2, 3, 4, 5, 6].flatMap((weekIndex) =>
      days.map((day) => ({ dayIndex: day.dayIndex, weekIndex })),
    )
    expect(schedule({ completed })).toBeNull()
  })

  it('never offers a week the block has already moved past', () => {
    const result = schedule({ currentWeek: 3, completed: [] })
    expect(result?.weekIndex).toBe(3)
  })
})

describe('trainingWeek', () => {
  const input = (overrides: Partial<ScheduleInput> = {}): ScheduleInput => ({
    days,
    weeks: 6,
    currentWeek: 1,
    completed: [],
    skipped: [],
    ...overrides,
  })
  const wholeWeek = (weekIndex: number) => days.map(({ dayIndex }) => ({ dayIndex, weekIndex }))

  it('stays put while the week has a day outstanding', () => {
    expect(trainingWeek(input({ completed: wholeWeek(1).slice(0, 3) }))).toBe(1)
  })

  it('advances when the last day is trained', () => {
    expect(trainingWeek(input({ completed: wholeWeek(1) }))).toBe(2)
  })

  it('advances when the last day is dropped rather than trained', () => {
    const week = wholeWeek(1)
    expect(trainingWeek(input({ completed: week.slice(0, 3), skipped: week.slice(3) }))).toBe(2)
  })

  it('advances past a week that was dropped entirely', () => {
    expect(trainingWeek(input({ skipped: wholeWeek(1) }))).toBe(2)
  })

  it('jumps to the deload with earlier weeks unfinished', () => {
    expect(trainingWeek(input({ currentWeek: 6, completed: wholeWeek(1) }))).toBe(6)
  })

  it('stays on the last week once the block is finished', () => {
    expect(trainingWeek(input({ currentWeek: 6, completed: wholeWeek(6) }))).toBe(6)
  })

  it('counts a week as started once a day is trained or dropped', () => {
    expect(isWeekStarted(input({ completed: wholeWeek(1) }), 2)).toBe(false)
    expect(isWeekStarted(input({ completed: [{ dayIndex: 0, weekIndex: 2 }] }), 2)).toBe(true)
    expect(isWeekStarted(input({ skipped: [{ dayIndex: 0, weekIndex: 2 }] }), 2)).toBe(true)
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

describe('a block rewritten mid-way', () => {
  /**
   * Rotating an accessory or swapping an anchor after joint pain writes a new frozen program,
   * and every ProgramDay gets a new id. Keying progress on the id meant the app forgot every
   * session already finished that week and walked the user back through days they had trained
   * two days earlier.
   */
  it('still knows which days are done after every id has changed', () => {
    const rewritten = [
      { programDayId: 'new-upperA', dayIndex: 0 },
      { programDayId: 'new-lowerA', dayIndex: 1 },
      { programDayId: 'new-upperB', dayIndex: 2 },
      { programDayId: 'new-lowerB', dayIndex: 3 },
    ]

    const next = nextScheduledSession({
      days: rewritten,
      weeks: 6,
      currentWeek: 3,
      // Logged against the *old* program's days, before the rewrite.
      completed: [
        { dayIndex: 0, weekIndex: 3 },
        { dayIndex: 1, weekIndex: 3 },
      ],
      skipped: [],
    })

    expect(next).toEqual({ programDayId: 'new-upperB', dayIndex: 2, weekIndex: 3 })
  })

  it('still respects a day dropped before the rewrite', () => {
    const next = nextScheduledSession({
      days: [
        { programDayId: 'new-a', dayIndex: 0 },
        { programDayId: 'new-b', dayIndex: 1 },
      ],
      weeks: 6,
      currentWeek: 1,
      completed: [],
      skipped: [{ dayIndex: 0, weekIndex: 1 }],
    })

    expect(next?.dayIndex).toBe(1)
  })
})
