import { describe, expect, it } from 'vitest'
import { daysToLog, isLoggedLate } from './late'

const now = new Date(2027, 0, 8, 9, 30)
const on = (day: number, hour = 12) => new Date(2027, 0, day, hour)
const longAgo = new Date(2026, 11, 1)

describe('daysToLog', () => {
  it('offers the last seven days at noon, newest first, without today', () => {
    const days = daysToLog(now, { planBuilt: longAgo })
    expect(days).toEqual([7, 6, 5, 4, 3, 2, 1].map((day) => on(day)))
  })

  it('offers only days after the last workout, so workouts stay in order', () => {
    const days = daysToLog(now, { planBuilt: longAgo, lastWorkout: on(5, 21) })
    expect(days).toEqual([on(7), on(6)])
  })

  it('offers nothing when the last workout was yesterday or today', () => {
    expect(daysToLog(now, { planBuilt: longAgo, lastWorkout: on(7, 6) })).toEqual([])
    expect(daysToLog(now, { planBuilt: longAgo, lastWorkout: on(8, 7) })).toEqual([])
  })

  it('offers the day the plan was built and nothing before it', () => {
    expect(daysToLog(now, { planBuilt: on(7, 18) })).toEqual([on(7)])
    expect(daysToLog(now, { planBuilt: on(8, 8) })).toEqual([])
  })
})

describe('isLoggedLate', () => {
  it('tells an earlier day from a long workout', () => {
    expect(isLoggedLate(null)).toBe(false)
    expect(isLoggedLate(240)).toBe(false)
    // Yesterday at noon, opened just after midnight.
    expect(isLoggedLate(12 * 60)).toBe(true)
  })
})
