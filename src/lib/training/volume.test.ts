import { describe, expect, it } from 'vitest'
import { volumeLoad } from './volume'

describe('volumeLoad', () => {
  it('sums load times reps', () => {
    expect(
      volumeLoad([
        { weight: 100, reps: 5 },
        { weight: 90, reps: 8 },
      ]),
    ).toBe(1220)
  })

  it('is zero for no sets', () => {
    expect(volumeLoad([])).toBe(0)
  })

  it('contributes nothing for an unloaded set', () => {
    expect(volumeLoad([{ weight: 0, reps: 15 }])).toBe(0)
  })
})
