import { describe, expect, it } from 'vitest'
import { restForEffort } from './rest'

describe('restForEffort', () => {
  it.each([
    { planned: 180, byRepsLeft: [240, 210, 180, 180, 150, 150] },
    { planned: 120, byRepsLeft: [165, 135, 120, 120, 105, 105] },
    { planned: 90, byRepsLeft: [120, 105, 90, 90, 75, 75] },
    { planned: 75, byRepsLeft: [105, 90, 75, 75, 60, 60] },
  ])('turns a planned $planned seconds into more or less by reps left', (row) => {
    expect([0, 1, 2, 3, 4, 5].map((left) => restForEffort(row.planned, left))).toEqual(
      row.byRepsLeft,
    )
  })

  it('never goes under a minute', () => {
    expect(restForEffort(60, 5)).toBe(60)
  })
})
