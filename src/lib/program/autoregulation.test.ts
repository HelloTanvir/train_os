import { describe, expect, it } from 'vitest'
import type { Joint } from '@/lib/validation/domain'
import { autoregulate, describeVerdict, MAX_SET_DELTA, workDone } from './autoregulation'

const feedback = (overrides: Partial<Parameters<typeof autoregulate>[0]> = {}, isComplete = true) =>
  autoregulate({ pump: 1, soreness: 1, jointPain: 0, workload: 1, ...overrides }, isComplete)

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
  it('holds volume and swaps the lifts that hurt', () => {
    expect(feedback({ jointPain: 2 })).toMatchObject({
      setDelta: 0,
      volumeHeld: true,
      swapLifts: true,
      reasons: ['joint pain'],
    })
  })

  it('overrides every other signal, not merely outweighs them', () => {
    const shoutingToAddVolume = feedback({ pump: 0, soreness: 0, workload: 0, jointPain: 2 })
    expect(shoutingToAddVolume.setDelta).toBe(0)
    expect(shoutingToAddVolume.volumeHeld).toBe(true)
  })

  it('does nothing special for a little joint discomfort', () => {
    expect(feedback({ jointPain: 1 })).toMatchObject({ volumeHeld: false, swapLifts: false })
  })
})

describe('describeVerdict', () => {
  it('names the muscles and the day when adding', () => {
    const text = describeVerdict(
      feedback({ pump: 0 }),
      ['CHEST', 'TRICEPS'],
      'Push A',
      [],
      null,
      false,
    )
    expect(text).toBe('Adding 1 set to chest and triceps next Push A.')
  })

  it('says the weights stay the same when cutting', () => {
    const text = describeVerdict(feedback({ workload: 2 }), ['QUADS'], 'Legs A', [], null, false)
    expect(text).toBe('Cutting 1 set from quads next Legs A, and the weights stay the same.')
  })

  describe('joint pain', () => {
    const pain = (
      swaps: Parameters<typeof describeVerdict>[3],
      joint: Joint | null = null,
      liftNamed = true,
    ) => describeVerdict(feedback({ jointPain: 2 }), ['BACK'], 'Upper A', swaps, joint, liftNamed)

    it('names the swap that will happen', () => {
      expect(
        pain([
          {
            exerciseId: 'a',
            from: 'Barbell row',
            to: 'Chest-supported row',
            outcome: 'LESS_TIRING',
          },
        ]),
      ).toBe(
        'Same number of sets next Upper A. Barbell row is swapped for Chest-supported row. Joint pain is a stop sign.',
      )
    })

    it('promises no swap when nothing gentler exists', () => {
      const text = pain([
        { exerciseId: 'a', from: 'Back extension', to: null, outcome: 'NOTHING_GENTLER' },
      ])
      expect(text).toBe(
        'Same number of sets next Upper A. Back extension stays, because your equipment has no gentler lift for the same muscle at these reps. Joint pain is a stop sign, so skip it if it still hurts.',
      )
    })

    it('tells the two apart when only one anchor can be swapped', () => {
      const text = pain([
        { exerciseId: 'a', from: 'Barbell row', to: 'Chest-supported row', outcome: 'LESS_TIRING' },
        { exerciseId: 'a', from: 'Machine press', to: null, outcome: 'NOTHING_GENTLER' },
      ])
      expect(text).toContain('Barbell row is swapped for Chest-supported row.')
      expect(text).toContain('Machine press stays')
    })

    it('names the joint when a swap is meant to spare it, and why another lift stays', () => {
      const text = pain(
        [
          {
            exerciseId: 'a',
            from: 'Barbell bench press',
            to: 'Flat dumbbell press',
            outcome: 'SPARES_JOINT',
          },
          { exerciseId: 'a', from: 'Barbell row', to: null, outcome: 'NOT_INVOLVED' },
        ],
        'SHOULDER',
      )
      expect(text).toBe(
        'Same number of sets next Upper A. Barbell bench press is swapped for Flat dumbbell press, which should ask less of your shoulder. Barbell row stays, because it asks little of your shoulder. Joint pain is a stop sign.',
      )
    })

    it('makes no claim about the joint when only fatigue chose the swap', () => {
      const text = pain(
        [
          {
            exerciseId: 'a',
            from: 'Barbell row',
            to: 'Chest-supported row',
            outcome: 'LESS_TIRING',
          },
        ],
        'ELBOW',
      )
      expect(text).not.toContain('elbow')
    })

    it('says so when none of the main lifts load the joint', () => {
      const text = pain(
        [{ exerciseId: 'a', from: 'Barbell row', to: null, outcome: 'NOT_INVOLVED' }],
        'LOWER_BACK',
      )
      expect(text).toContain('None of its main lifts ask much of your lower back')
      expect(text).toContain('leave out whatever hurt')
    })

    it('says what is held when the user is not sure which lift hurt', () => {
      expect(pain([], 'SHOULDER', false)).toContain(
        'Nothing you keep from today that loads your shoulder goes up next time',
      )
      expect(pain(null, null, false)).toContain('Nothing you keep from today goes up next time')
      expect(pain([], 'SHOULDER')).not.toContain('goes up')
    })

    it('says a lift done only for today changes nothing in the plan', () => {
      const text = pain([
        { exerciseId: 'a', from: 'Weighted dip', to: null, outcome: 'TODAY_ONLY' },
      ])
      expect(text).toBe(
        'Same number of sets next Upper A. Weighted dip was only for today. New plans avoid it for 26 weeks. Joint pain is a stop sign.',
      )
    })

    it('still holds volume when every main lift was replaced for the day', () => {
      expect(pain([])).toBe(
        'Same number of sets next Upper A. Joint pain is a stop sign, so leave out whatever hurt until it settles.',
      )
    })

    it('promises nothing when the block has no later session', () => {
      const text = pain(null)
      expect(text).not.toContain('swapped')
      expect(text).not.toContain('Same number of sets')
      expect(text).toContain('stop sign')
    })
  })

  it('still offers something useful when volume is unchanged', () => {
    expect(describeVerdict(feedback(), ['CHEST'], 'Push A', [], null, false)).toContain(
      'Add weight or a rep',
    )
  })

  it('does not ask for more weight after a set under the rep range', () => {
    expect(describeVerdict(feedback(), ['CHEST'], 'Push A', [], null, false, ['Bench Press'])).toBe(
      'Same sets next time.',
    )
  })
})

describe('a workout with planned sets left out', () => {
  it('never adds sets, and says why', () => {
    for (const answer of [{ workload: 0 }, { pump: 0 }, { pump: 0, soreness: 0, workload: 0 }]) {
      expect(feedback(answer, false)).toMatchObject({
        setDelta: 0,
        reasons: ['some planned sets left out'],
      })
    }
  })

  it('still cuts sets, and still holds and swaps for joint pain', () => {
    expect(feedback({ workload: 2 }, false)).toEqual(feedback({ workload: 2 }))
    expect(feedback({ jointPain: 2, workload: 0 }, false)).toEqual(
      feedback({ jointPain: 2, workload: 0 }),
    )
  })

  it('is one where any lift came up short, and covers only the muscles trained', () => {
    const chest = { muscle: 'CHEST', askedSets: 4, doneSets: 4 }
    const back = { muscle: 'BACK', askedSets: 3, doneSets: 3 }
    expect(workDone([chest, back])).toEqual({ isComplete: true, muscles: ['CHEST', 'BACK'] })
    expect(workDone([chest, { ...back, doneSets: 2 }])).toEqual({
      isComplete: false,
      muscles: ['CHEST', 'BACK'],
    })
    expect(workDone([chest, { ...back, doneSets: 0 }])).toEqual({
      isComplete: false,
      muscles: ['CHEST'],
    })
  })

  it('is not one where a lift got more sets than asked for, which cannot cover for another', () => {
    const chest = { muscle: 'CHEST', askedSets: 4, doneSets: 6 }
    expect(workDone([chest]).isComplete).toBe(true)
    expect(workDone([chest, { ...chest, doneSets: 2 }]).isComplete).toBe(false)
  })
})
