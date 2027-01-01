import { describe, expect, it } from 'vitest'
import type { Equipment, Unit } from '@/lib/validation/domain'
import {
  convertLoad,
  loadAtMost,
  loadIncrement,
  loadToRepeat,
  nearestLoad,
  nextLoad,
  roundDownToIncrement,
  roundToIncrement,
  stepLoad,
} from './load'

describe('loadIncrement', () => {
  it('uses a pair of the smallest plates for a barbell', () => {
    expect(loadIncrement('BARBELL', 'KG')).toBe(2.5)
    expect(loadIncrement('BARBELL', 'LB')).toBe(5)
  })

  it('uses the coarser stack step for machines', () => {
    expect(loadIncrement('MACHINE', 'KG')).toBe(5)
  })
})

describe('roundToIncrement', () => {
  it('snaps to the nearest step', () => {
    expect(roundToIncrement(93, 2.5)).toBe(92.5)
    expect(roundToIncrement(94, 2.5)).toBe(95)
  })

  it('leaves a load already on the grid alone', () => {
    expect(roundToIncrement(92.5, 2.5)).toBe(92.5)
  })

  it('does not leak floating point noise', () => {
    expect(roundToIncrement(0.1 + 0.2, 0.1)).toBe(0.3)
  })
})

describe('roundDownToIncrement', () => {
  it('never rounds up', () => {
    expect(roundDownToIncrement(94.9, 2.5)).toBe(92.5)
    expect(roundDownToIncrement(95, 2.5)).toBe(95)
  })
})

describe('nextLoad on the usual steps', () => {
  // Whatever the reps say: one step up is small enough not to ask.
  const next = (weight: number, equipment: Equipment, unit: Unit) =>
    nextLoad([{ weight, reps: 1, rir: 0 }], { reps: 8, rir: 3 }, { equipment, unit, gym: null })

  it('adds one increment', () => {
    expect(next(92.5, 'BARBELL', 'KG')).toEqual({ weight: 95 })
    expect(next(135, 'BARBELL', 'LB')).toEqual({ weight: 140 })
  })

  it('snaps a hand-typed load onto the grid rather than off it', () => {
    expect(next(93, 'BARBELL', 'KG')).toEqual({ weight: 95 })
  })

  it('adds the coarser step on a machine', () => {
    expect(next(60, 'MACHINE', 'KG')).toEqual({ weight: 65 })
  })
})

describe('with the weights a gym has', () => {
  const gym = { dumbbells: [10, 12, 14, 20, 30], plates: [20, 10, 5, 2.5] }
  const dumbbells = { equipment: 'DUMBBELL', unit: 'KG', gym } as const
  const barbell = { equipment: 'BARBELL', unit: 'KG', gym } as const

  it('picks the nearest, and the heaviest that is light enough', () => {
    expect(nearestLoad(12.5, dumbbells)).toBe(12)
    expect(nearestLoad(25, dumbbells)).toBe(30)
    expect(loadAtMost(19.9, dumbbells)).toBe(14)
    expect(loadAtMost(3, dumbbells)).toBe(10)
    expect(loadAtMost(99, dumbbells)).toBe(30)
  })

  it('moves the buttons along the list and stops at its ends', () => {
    expect(stepLoad(14, 1, dumbbells)).toBe(20)
    expect(stepLoad(13, -1, dumbbells)).toBe(12)
    expect(stepLoad(0, 1, dumbbells)).toBe(10)
    expect(stepLoad(30, 1, dumbbells)).toBe(30)
    expect(stepLoad(10, -1, dumbbells)).toBe(10)
  })

  it('makes barbell weights from the plates there are', () => {
    // No 1.25s, so the bar moves in fives.
    expect(loadAtMost(42.5, barbell)).toBe(40)
    expect(stepLoad(40, 1, barbell)).toBe(45)
  })

  it('brings a weight being repeated down to the list, and never up to it', () => {
    expect(loadToRepeat(12.5, dumbbells)).toBe(12)
    expect(loadToRepeat(4, dumbbells)).toBe(4)
    expect(loadToRepeat(12.5, { ...dumbbells, gym: null })).toBe(12.5)
  })

  it('leaves other equipment, and dumbbells nobody listed, on the usual steps', () => {
    expect(stepLoad(60, 1, { ...dumbbells, equipment: 'MACHINE' })).toBe(65)
    expect(stepLoad(10, 1, { ...dumbbells, gym: { ...gym, dumbbells: [] } })).toBe(12.5)
  })

  describe('going up', () => {
    const target = { reps: 8, rir: 2 }
    const next = (weight: number, reps: number, rir: number, list: readonly number[]) =>
      nextLoad([{ weight, reps, rir }], target, {
        ...dumbbells,
        gym: { ...gym, dumbbells: [...list] },
      })

    it('takes the heaviest that fits, up to the usual step', () => {
      // An estimated max of 29.3 allows 22 for 8 with 2 left.
      expect(next(20, 12, 2, [20, 21, 22, 22.5, 24])).toEqual({ weight: 22 })
      expect(next(20, 25, 2, [20, 21, 22, 22.5, 24])).toEqual({ weight: 22.5 })
    })

    it('waits until a bigger jump fits', () => {
      expect(next(14, 12, 2, gym.dumbbells)).toEqual({ weight: null, heavier: 20 })
      expect(next(14, 26, 2, gym.dumbbells)).toEqual({ weight: 20 })
    })

    it('is held back by the weakest set', () => {
      const sets = [
        { weight: 14, reps: 26, rir: 2 },
        { weight: 14, reps: 15, rir: 2 },
      ]
      expect(nextLoad(sets, target, dumbbells)).toEqual({ weight: null, heavier: 20 })
    })

    it('has nowhere to go from the heaviest', () => {
      expect(next(30, 30, 5, gym.dumbbells)).toEqual({ weight: null, heavier: null })
    })

    it('does not jump to the lightest there is from a weight well under it', () => {
      expect(next(4, 12, 2, gym.dumbbells)).toEqual({ weight: null, heavier: 10 })
    })
  })
})

describe('convertLoad', () => {
  it('gives back the round number a converted load came from', () => {
    expect(convertLoad(102.06, 'KG', 'LB')).toBe(225)
    expect(convertLoad(45.36, 'KG', 'LB')).toBe(100)
    expect(convertLoad(220.46, 'LB', 'KG')).toBe(100)
  })

  it('leaves a load in its own unit alone', () => {
    expect(convertLoad(61.3, 'KG', 'KG')).toBe(61.3)
  })
})
