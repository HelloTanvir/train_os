import { describe, expect, it } from 'vitest'
import { compareSetStrength, effectiveReps, estimateOneRepMax, isPersonalRecord } from './e1rm'

describe('effectiveReps', () => {
  it('adds reps in reserve to the reps performed', () => {
    expect(effectiveReps({ weight: 100, reps: 8, rir: 2 })).toBe(10)
    expect(effectiveReps({ weight: 100, reps: 8, rir: 0 })).toBe(8)
  })
})

describe('estimateOneRepMax', () => {
  it('returns the load itself for a single rep to failure', () => {
    expect(estimateOneRepMax({ weight: 100, reps: 1, rir: 0 })).toBeCloseTo(100 * (1 + 1 / 30))
  })

  it('scores a set left in reserve above the same set taken to failure', () => {
    const toFailure = estimateOneRepMax({ weight: 100, reps: 8, rir: 0 })
    const leftInReserve = estimateOneRepMax({ weight: 100, reps: 8, rir: 3 })
    expect(leftInReserve).toBeGreaterThan(toFailure)
  })

  it('rises strictly with load and with reps', () => {
    const base = estimateOneRepMax({ weight: 100, reps: 8, rir: 1 })
    expect(estimateOneRepMax({ weight: 102.5, reps: 8, rir: 1 })).toBeGreaterThan(base)
    expect(estimateOneRepMax({ weight: 100, reps: 9, rir: 1 })).toBeGreaterThan(base)
  })

  it('does not plateau on high-rep isolation sets', () => {
    const fifteen = estimateOneRepMax({ weight: 20, reps: 15, rir: 3 })
    const sixteen = estimateOneRepMax({ weight: 20, reps: 16, rir: 3 })
    expect(sixteen).toBeGreaterThan(fifteen)
  })

  it('has no estimated max for an unloaded set', () => {
    expect(estimateOneRepMax({ weight: 0, reps: 12, rir: 1 })).toBe(0)
  })
})

describe('compareSetStrength', () => {
  it('ranks unloaded sets of the same exercise on effective reps', () => {
    const twelve = { weight: 0, reps: 12, rir: 0 }
    const fifteen = { weight: 0, reps: 15, rir: 0 }
    expect(compareSetStrength(fifteen, twelve)).toBeGreaterThan(0)
    expect(compareSetStrength(twelve, fifteen)).toBeLessThan(0)
  })

  it('ranks any loaded set above an unloaded one', () => {
    const loaded = { weight: 2.5, reps: 5, rir: 0 }
    const unloaded = { weight: 0, reps: 20, rir: 0 }
    expect(compareSetStrength(loaded, unloaded)).toBeGreaterThan(0)
  })
})

describe('isPersonalRecord', () => {
  it('is true for more load at the same effort', () => {
    expect(
      isPersonalRecord({ weight: 102.5, reps: 5, rir: 2 }, { weight: 100, reps: 5, rir: 2 }),
    ).toBe(true)
  })

  it('is true for an extra rep at the same load', () => {
    expect(
      isPersonalRecord({ weight: 100, reps: 6, rir: 2 }, { weight: 100, reps: 5, rir: 2 }),
    ).toBe(true)
  })

  it('is false for the same set repeated', () => {
    const set = { weight: 100, reps: 5, rir: 2 }
    expect(isPersonalRecord(set, set)).toBe(false)
  })

  it('is false when reps went up but RIR fell by more', () => {
    expect(
      isPersonalRecord({ weight: 100, reps: 6, rir: 0 }, { weight: 100, reps: 5, rir: 2 }),
    ).toBe(false)
  })

  it('is true on the first weighted rep of a previously bodyweight lift', () => {
    expect(
      isPersonalRecord({ weight: 2.5, reps: 8, rir: 1 }, { weight: 0, reps: 12, rir: 1 }),
    ).toBe(true)
  })
})
