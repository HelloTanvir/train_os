import { describe, expect, it } from 'vitest'
import { nextStartingLoad, startingLoadFromHistory, type StartingLoadTarget } from './starting-load'

/** 3 sets of 8-12 with 3 in reserve, on a barbell. */
const target: StartingLoadTarget = {
  repRangeLow: 8,
  repRangeHigh: 12,
  targetRir: 3,
  equipment: 'BARBELL',
  unit: 'KG',
  gym: null,
}

const after = (weight: number, reps: number, rir: number, overrides = {}) =>
  nextStartingLoad({ weight, reps, rir }, { ...target, ...overrides })

describe('sizing the next set of a new lift', () => {
  it.each([
    ['at the bottom of the range', 8, 3],
    ['at the top of the range', 12, 3],
    ['in the range but harder than planned', 9, 0],
    ['under the range because it was stopped early', 6, 6],
  ])('keeps a weight that landed %s', (_case, reps, rir) => {
    expect(after(60, reps, rir)).toEqual({ weight: 60, fit: 'FITS' })
  })

  it('goes up when there were more reps left than the range allows', () => {
    // 20 reps to failure at 40 is an estimated max of 66.7, and 8 at 3 RIR is 73% of it.
    expect(after(40, 12, 8)).toEqual({ weight: 47.5, fit: 'TOO_LIGHT' })
  })

  it('comes down when the set missed the range', () => {
    // 4 reps to failure at 80 is an estimated max of 90.7.
    expect(after(80, 4, 0)).toEqual({ weight: 65, fit: 'TOO_HEAVY' })
  })

  it('rounds down to what the equipment allows, in either unit', () => {
    expect(after(40, 12, 8, { equipment: 'MACHINE' }).weight).toBe(45)
    expect(after(90, 12, 8, { unit: 'LB' }).weight).toBe(105)
  })

  it('only uses weights the gym has', () => {
    const gym = { dumbbells: [30, 40, 50], plates: [20, 10, 5, 2.5] }
    expect(after(40, 12, 8, { gym }).weight).toBe(45)
    expect(after(40, 12, 8, { gym, equipment: 'DUMBBELL' })).toEqual({ weight: 40, fit: 'FITS' })
    expect(after(50, 4, 0, { gym, equipment: 'DUMBBELL' }).weight).toBe(40)
  })

  it('stays put when the next plate up would be too much', () => {
    expect(after(10, 12, 4, { equipment: 'DUMBBELL' })).toEqual({ weight: 10, fit: 'FITS' })
  })

  it('never goes below the lightest load there is', () => {
    expect(after(5, 2, 0, { equipment: 'MACHINE' })).toEqual({ weight: 5, fit: 'FITS' })
  })

  it.each(['BODYWEIGHT', 'BAND'] as const)('does not size a %s lift', (equipment) => {
    expect(after(10, 3, 0, { equipment }).weight).toBe(10)
  })

  it('leaves an unloaded machine unloaded', () => {
    expect(after(0, 12, 10, { equipment: 'MACHINE' }).weight).toBe(0)
  })
})

/**
 * Lifters who tire from set to set and think they had fewer reps left than they did, which is
 * the usual mistake. What matters is where the last set of the first session ends up.
 */
describe('a first session', () => {
  const ONE_REP_MAX = 100
  /** What 10 reps with 3 left takes, by the same estimate the app uses. */
  const RIGHT = ONE_REP_MAX / (1 + 13 / 30)

  function train(start: number, unseenReps: number): number[] {
    const loads = [Math.round((RIGHT * start) / 2.5) * 2.5]
    for (let index = 0; index < 2; index += 1) {
      const load = loads.at(-1) ?? 0
      const toFailure = Math.max(1, Math.floor(30 * ((ONE_REP_MAX * 0.97 ** index) / load - 1)))
      const reps = Math.min(12, Math.max(Math.min(8, toFailure), toFailure - 3))
      const rir = Math.min(10, Math.max(0, toFailure - reps - unseenReps))
      loads.push(after(load, reps, rir).weight)
    }
    return loads
  }

  it.each([
    ['three quarters of the right weight', 0.75, 0],
    ['three quarters of it and misjudged', 0.75, 2],
    ['the right weight', 1, 0],
    ['a quarter too much', 1.25, 0],
    ['a quarter too much and misjudged', 1.25, 2],
  ])('ends near the right weight from %s', (_case, start, unseenReps) => {
    const last = train(start, unseenReps).at(-1) ?? 0
    expect(last / RIGHT).toBeGreaterThan(0.85)
    expect(last / RIGHT).toBeLessThan(1.1)
  })

  it('gets closer, not all the way, from half the right weight', () => {
    const loads = train(0.5, 0)
    expect(loads[1]).toBeGreaterThan(loads[0] ?? 0)
    expect(loads[2]).toBeGreaterThan(loads[1] ?? 0)
    expect((loads[2] ?? 0) / RIGHT).toBeLessThan(0.95)
  })
})

describe('opening a lift from imported history', () => {
  const from = (sets: { weight: number; reps: number; rir: number | null }[], overrides = {}) =>
    startingLoadFromHistory(sets, { ...target, ...overrides })

  it('sizes the best set for the bottom of the range', () => {
    // 100 for 5 with 1 left is a max of 120, and 8 reps with 3 left is 120 / 1.367.
    expect(from([{ weight: 100, reps: 5, rir: 1 }])).toBe(87.5)
    expect(
      from([
        { weight: 60, reps: 5, rir: 1 },
        { weight: 100, reps: 5, rir: 1 },
      ]),
    ).toBe(87.5)
  })

  it('goes lighter when the effort is not known, never heavier', () => {
    const unknown = from([{ weight: 100, reps: 5, rir: null }])!
    for (const rir of [0, 1, 4]) {
      expect(unknown).toBeLessThanOrEqual(from([{ weight: 100, reps: 5, rir }])!)
    }
  })

  it('says nothing without a weight to go on', () => {
    expect(from([])).toBeNull()
    expect(from([{ weight: 0, reps: 10, rir: 2 }])).toBeNull()
    // Added weight leaves out the body, so an estimated max from it means nothing.
    expect(from([{ weight: 20, reps: 5, rir: 1 }], { equipment: 'BODYWEIGHT' })).toBeNull()
  })
})
