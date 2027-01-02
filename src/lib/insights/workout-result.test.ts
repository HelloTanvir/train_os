import { describe, expect, it } from 'vitest'
import { beatenLifts, type LiftBefore } from './workout-result'

const set = (weight: number, reps: number, rir = 2) => ({ weight, reps, rir })
const row = (...sets: ReturnType<typeof set>[]) => [{ exerciseId: 'row', name: 'Row', sets }]
const before = (lastTime: LiftBefore['lastTime'], best = lastTime) =>
  new Map([['row', { lastTime, best }]])

describe('beatenLifts', () => {
  it('names the strongest set that beat last time', () => {
    expect(beatenLifts(row(set(60, 9), set(62.5, 8), set(62.5, 6)), before(set(60, 8)))).toEqual([
      { name: 'Row', set: set(62.5, 8), was: set(60, 8), isBest: true },
    ])
  })

  it('does not call it the best yet when an older set was stronger', () => {
    const [beaten] = beatenLifts(row(set(60, 9)), before(set(60, 8), set(80, 8)))
    expect(beaten?.isBest).toBe(false)
  })

  it('leaves out a lift that went the same or worse', () => {
    expect(beatenLifts(row(set(60, 8), set(60, 7)), before(set(60, 8)))).toEqual([])
    // More reps with so much less weight is not stronger.
    expect(beatenLifts(row(set(40, 10)), before(set(60, 8)))).toEqual([])
  })

  it('leaves out the same numbers with more reps left', () => {
    expect(beatenLifts(row(set(60, 8, 4)), before(set(60, 8, 1)))).toEqual([])
  })

  it('compares reps when there is no weight', () => {
    expect(beatenLifts(row(set(0, 12)), before(set(0, 10)))).toMatchObject([{ was: set(0, 10) }])
  })

  it('goes by imported history the first time a lift is done here', () => {
    expect(beatenLifts(row(set(60, 9)), before(null, set(60, 8)))).toMatchObject([
      { was: set(60, 8), isBest: true },
    ])
  })

  it('says nothing about a lift done for the first time', () => {
    expect(beatenLifts(row(set(60, 8)), new Map())).toEqual([])
    expect(beatenLifts(row(set(60, 8)), before(null))).toEqual([])
  })
})
