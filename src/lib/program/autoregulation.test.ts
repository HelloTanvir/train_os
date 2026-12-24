import { describe, expect, it } from 'vitest'
import { autoregulate, describeVerdict, MAX_SET_DELTA } from './autoregulation'

const feedback = (overrides: Partial<Parameters<typeof autoregulate>[0]> = {}) =>
  autoregulate({ pump: 1, soreness: 1, jointPain: 0, workload: 1, ...overrides })

describe('autoregulate', () => {
  it('changes nothing when everything was about right', () => {
    expect(feedback()).toMatchObject({ setDelta: 0, volumeHeld: false, reasons: [] })
  })

  it('adds a set for a low pump', () => {
    expect(feedback({ pump: 0 }).setDelta).toBe(1)
  })

  it('adds a set when the muscle never got sore', () => {
    expect(feedback({ soreness: 0 }).setDelta).toBe(1)
  })

  it('takes a set away when the muscle was still sore going in', () => {
    expect(feedback({ soreness: 2 }).setDelta).toBe(-1)
  })

  it('adds a set when the session felt easy', () => {
    expect(feedback({ workload: 0 }).setDelta).toBe(1)
  })

  it('takes a set away when the effort went past the line', () => {
    expect(feedback({ workload: 2 }).setDelta).toBe(-1)
  })

  it('clamps the increase however many signals point the same way', () => {
    expect(feedback({ pump: 0, soreness: 0, workload: 0 }).setDelta).toBe(MAX_SET_DELTA)
  })

  it('clamps the decrease the same way', () => {
    expect(feedback({ soreness: 2, workload: 2 }).setDelta).toBe(-MAX_SET_DELTA)
  })

  it('lets signals cancel out', () => {
    expect(feedback({ pump: 0, workload: 2 }).setDelta).toBe(0)
  })

  it('records what drove the number', () => {
    expect(feedback({ pump: 0, soreness: 2 }).reasons).toEqual(['low pump', 'still sore going in'])
  })
})

describe('joint pain', () => {
  it('holds volume and swaps the anchor', () => {
    expect(feedback({ jointPain: 2 })).toMatchObject({
      setDelta: 0,
      volumeHeld: true,
      swapAnchor: true,
      reasons: ['joint pain'],
    })
  })

  it('overrides every other signal, not merely outweighs them', () => {
    const shoutingToAddVolume = feedback({ pump: 0, soreness: 0, workload: 0, jointPain: 2 })
    expect(shoutingToAddVolume.setDelta).toBe(0)
    expect(shoutingToAddVolume.volumeHeld).toBe(true)
  })

  it('does nothing special for a little joint discomfort', () => {
    expect(feedback({ jointPain: 1 })).toMatchObject({ volumeHeld: false, swapAnchor: false })
  })
})

describe('describeVerdict', () => {
  it('names the muscles and the day when adding', () => {
    const text = describeVerdict(feedback({ pump: 0 }), ['CHEST', 'TRICEPS'], 'Push A', [])
    expect(text).toBe('Adding 1 set to chest and triceps next Push A.')
  })

  it('says the load stays flat when cutting', () => {
    const text = describeVerdict(feedback({ workload: 2 }), ['QUADS'], 'Legs A', [])
    expect(text).toBe('Cutting 1 set from quads next Legs A, load stays flat.')
  })

  describe('joint pain', () => {
    const pain = (anchorSwaps: Parameters<typeof describeVerdict>[3]) =>
      describeVerdict(feedback({ jointPain: 2 }), ['BACK'], 'Upper A', anchorSwaps)

    it('names the swap that will happen', () => {
      expect(pain([{ from: 'Barbell row', to: 'Chest-supported row' }])).toBe(
        'Volume holds next Upper A. Barbell row is swapped for Chest-supported row. Joint pain is a stop sign.',
      )
    })

    it('promises no swap when nothing gentler exists', () => {
      const text = pain([{ from: 'Back extension', to: null }])
      expect(text).toBe(
        'Volume holds next Upper A. Back extension stays, because your equipment has no gentler lift for the same muscle at these reps. Joint pain is a stop sign, so skip it if it still hurts.',
      )
    })

    it('tells the two apart when only one anchor can be swapped', () => {
      const text = pain([
        { from: 'Barbell row', to: 'Chest-supported row' },
        { from: 'Machine press', to: null },
      ])
      expect(text).toContain('Barbell row is swapped for Chest-supported row.')
      expect(text).toContain('Machine press stays')
    })

    it('promises nothing when the block has no later session', () => {
      const text = pain([])
      expect(text).not.toContain('swapped')
      expect(text).not.toContain('Volume holds')
      expect(text).toContain('stop sign')
    })
  })

  it('still offers something useful when volume is unchanged', () => {
    expect(describeVerdict(feedback(), ['CHEST'], 'Push A', [])).toContain('add load or a rep')
  })
})
