import { describe, expect, it } from 'vitest'
import { toSeries } from './chart-series'

const point = (day: number, topSetE1rm: number) => ({
  sessionId: `session-${day}`,
  date: new Date(Date.UTC(2026, 0, day)),
  topSetE1rm,
  averageRir: 2,
  plannedRir: 2,
})

describe('toSeries', () => {
  it('leaves out a lift with fewer than two sessions', () => {
    const series = toSeries([
      { exerciseId: 'none', name: 'None', points: [] },
      { exerciseId: 'one', name: 'One', points: [point(1, 100)] },
      { exerciseId: 'two', name: 'Two', points: [point(1, 100), point(8, 105)] },
    ])

    expect(series).toEqual([
      {
        exerciseId: 'two',
        name: 'Two',
        points: [
          { date: '2026-01-01T00:00:00.000Z', e1rm: 100 },
          { date: '2026-01-08T00:00:00.000Z', e1rm: 105 },
        ],
      },
    ])
  })
})
