import { describe, expect, it } from 'vitest'
import type { Unit } from '@/lib/validation/domain'
import { loadIncrement } from './load'
import { BARS, platesFor } from './plates'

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
})
