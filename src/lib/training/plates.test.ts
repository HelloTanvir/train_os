import { describe, expect, it } from 'vitest'
import type { Unit } from '@/lib/validation/domain'
import { loadIncrement } from './load'
import { barbellWeights, BARS, PLATES, platesFor } from './plates'

describe('platesFor', () => {
  it('loads the heaviest plates first, per side', () => {
    expect(platesFor(100, 20, 'KG')).toEqual({ perSide: [25, 15], total: 100 })
    expect(platesFor(225, 45, 'LB')).toEqual({ perSide: [45, 45], total: 225 })
  })

  it('counts the bar that is actually in use', () => {
    expect(platesFor(30, 10, 'KG')).toEqual({ perSide: [10], total: 30 })
  })

  it('needs no plates for the bar on its own', () => {
    expect(platesFor(20, 20, 'KG')).toEqual({ perSide: [], total: 20 })
  })

  it('has no answer below the bar', () => {
    expect(platesFor(17.5, 20, 'KG')).toBeNull()
  })

  it('gives the nearest lighter load when the weight cannot be made', () => {
    expect(platesFor(61, 20, 'KG')).toEqual({ perSide: [20], total: 60 })
    expect(platesFor(62.4, 20, 'KG')).toEqual({ perSide: [20], total: 60 })
    expect(platesFor(137.5, 45, 'LB')).toEqual({ perSide: [45], total: 135 })
  })

  // Otherwise Ledger would suggest weights that its own plate line says cannot be loaded.
  it.each<Unit>(['KG', 'LB'])('can make every %s weight Ledger suggests, on every bar', (unit) => {
    const step = loadIncrement('BARBELL', unit)
    for (const bar of BARS[unit]) {
      for (let weight = Math.ceil(bar / step) * step; weight <= 400; weight += step) {
        expect(platesFor(weight, bar, unit)?.total).toBe(weight)
      }
    }
  })

  it('uses only the sizes the gym has, even when the heaviest one is no help', () => {
    expect(platesFor(100, 20, 'KG', [25, 20])).toEqual({ perSide: [20, 20], total: 100 })
    expect(platesFor(42.5, 20, 'KG', [20, 10, 5, 2.5])).toEqual({ perSide: [10], total: 40 })
    expect(platesFor(50, 20, 'KG', [20])).toEqual({ perSide: [], total: 20 })
  })
})

describe('barbellWeights', () => {
  it.each<Unit>(['KG', 'LB'])('can all be loaded, on some bar, in %s', (unit) => {
    for (const plates of [PLATES[unit], PLATES[unit].slice(0, -1), PLATES[unit].slice(0, 2)]) {
      const weights = barbellWeights(plates, unit, 300)
      expect(weights.length).toBeGreaterThan(5)
      for (const weight of weights) {
        expect(
          BARS[unit].some((bar) => platesFor(weight, bar, unit, plates)?.total === weight),
        ).toBe(true)
      }
    }
  })

  it('keeps light bars out of the weights above the standard one', () => {
    const weights = barbellWeights([20, 10, 5, 2.5], 'KG', 40)
    expect(weights).toEqual([7.5, 10, 12.5, 15, 17.5, 20, 25, 30, 35, 40])
  })
})
