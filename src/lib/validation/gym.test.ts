import { describe, expect, it } from 'vitest'
import { dumbbellRange, gymWeightsSchema } from './gym'

describe('dumbbellRange', () => {
  it('lists every step, both ends included', () => {
    expect(dumbbellRange(2.5, 10, 2.5)).toEqual([2.5, 5, 7.5, 10])
    expect(dumbbellRange(1, 2, 0.1)).toHaveLength(11)
  })

  it('stops short when the steps miss the heaviest', () => {
    expect(dumbbellRange(10, 15, 2)).toEqual([10, 12, 14])
  })

  it('takes a single weight without a step', () => {
    expect(dumbbellRange(16, 16, 0)).toEqual([16])
  })

  it.each([
    ['backwards', 20, 10, 2],
    ['without a step', 10, 20, 0],
    ['with a step that goes down', 10, 20, -2],
    ['from nothing', 0, 20, 2],
    ['that is not a number', Number.NaN, 20, 2],
    ['too long to be a rack', 1, 500, 0.5],
  ])('refuses a range %s', (_case, from, to, step) => {
    expect(dumbbellRange(from, to, step)).toBeNull()
  })
})

describe('gymWeightsSchema', () => {
  it('sorts and removes repeats', () => {
    expect(gymWeightsSchema('KG').parse({ dumbbells: [12, 1.1, 12], plates: [5, 20, 5] })).toEqual({
      dumbbells: [1.1, 12],
      plates: [20, 5],
    })
  })

  it('refuses plates of the other unit, and none at all', () => {
    const accepts = (plates: number[]) =>
      gymWeightsSchema('KG').safeParse({ dumbbells: [], plates }).success
    expect(accepts([45])).toBe(false)
    expect(accepts([])).toBe(false)
    expect(accepts([20])).toBe(true)
  })
})
