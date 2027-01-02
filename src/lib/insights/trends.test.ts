import { describe, expect, it } from 'vitest'
import { analyseTrend, MINIMUM_POINTS } from './trends'

const point = (topSetE1rm: number, averageRir: number, day: number, plannedRir = 2) => ({
  sessionId: `s${day}`,
  date: new Date(2026, 0, day),
  topSetE1rm,
  averageRir,
  plannedRir,
})

describe('analyseTrend', () => {
  it('says nothing until there is enough history', () => {
    expect(analyseTrend([point(100, 2, 1), point(101, 2, 2)]).verdict).toBe('TOO_EARLY')
    expect(analyseTrend([]).verdict).toBe('TOO_EARLY')
  })

  it('needs no more than three sessions to say something', () => {
    const climbing = [point(100, 2, 1), point(103, 2, 2), point(106, 2, 3)]
    expect(climbing).toHaveLength(MINIMUM_POINTS)
    expect(analyseTrend(climbing).verdict).toBe('CLIMBING')
  })

  it('calls a steady rise climbing', () => {
    const trend = analyseTrend([
      point(100, 2, 1),
      point(102, 2, 2),
      point(104, 2, 3),
      point(107, 2, 4),
    ])
    expect(trend.verdict).toBe('CLIMBING')
    expect(trend.change).toBeGreaterThan(0.05)
  })

  it('separates a drift from a plain stall', () => {
    // Same numbers, but bought at a steadily higher price.
    const drift = analyseTrend([
      point(100, 2, 1),
      point(100.5, 2, 2),
      point(100, 1, 3),
      point(100.2, 1, 4),
    ])
    expect(drift.verdict).toBe('RIR_DRIFT')
    expect(drift.effortIncrease).toBeCloseTo(1)

    // The same flat numbers at unchanged effort are a stall, not a drift — there is no
    // extra price being paid, so there is nothing new to report.
    const stall = analyseTrend([
      point(100, 2, 1),
      point(100.5, 2, 2),
      point(100, 2, 3),
      point(100.2, 2, 4),
    ])
    expect(stall.verdict).toBe('STALLED')
    expect(stall.effortIncrease).toBe(0)
  })

  it('does not call a lift that follows the plan a drift', () => {
    // 60 kg for 5, 6, 6 and 7, as the block goes from 3 reps left to 1: the same estimated max.
    const followed = analyseTrend([
      point(76, 3, 1, 3),
      point(76, 2, 2, 2),
      point(76, 2, 3, 2),
      point(76, 1, 4, 1),
    ])
    expect(followed.verdict).toBe('STALLED')
    expect(followed.effortIncrease).toBe(0)
  })

  it('calls it a drift when effort climbs faster than the plan asks', () => {
    const trend = analyseTrend([point(76, 3, 1, 3), point(76, 1, 2, 2), point(76, 0, 3, 2)])
    expect(trend.verdict).toBe('RIR_DRIFT')
    expect(trend.effortIncrease).toBe(2)
  })

  it('does not call it a drift when sets that started too easy catch up with the plan', () => {
    const trend = analyseTrend([point(76, 5, 1, 3), point(76, 3, 2, 2), point(76, 1, 3, 1)])
    expect(trend.verdict).toBe('STALLED')
  })

  it('catches the same effort carried into an easy week', () => {
    const trend = analyseTrend([point(76, 1, 1, 1), point(76, 1, 2, 0.5), point(76, 1, 3, 3.5)])
    expect(trend.verdict).toBe('RIR_DRIFT')
  })

  it('calls a fall a fall rather than a stall', () => {
    const trend = analyseTrend([point(110, 1, 1), point(106, 1, 2), point(104, 1, 3)])
    expect(trend.verdict).toBe('FALLING')
  })

  it('only looks at the recent window', () => {
    const long = [
      point(60, 3, 1),
      point(70, 3, 2),
      point(80, 3, 3),
      point(100, 2, 4),
      point(100, 2, 5),
      point(100, 2, 6),
      point(100, 2, 7),
    ]
    // The ancient climb is outside the window; the recent flat stretch is what is reported.
    expect(analyseTrend(long).verdict).not.toBe('CLIMBING')
  })

  it('does not divide by a zero starting max', () => {
    expect(analyseTrend([point(0, 2, 1), point(0, 2, 2), point(0, 2, 3)]).verdict).toBe('TOO_EARLY')
  })
})
