import { describe, expect, it } from 'vitest'
import { BLOCK_WEEKS } from './generate'
import {
  blockWeeks,
  progressExercise,
  setsForWeek,
  weekPrescription,
  type PerformedSet,
  type ProgressionInput,
} from './progression'

describe('the block ramp', () => {
  it('runs for the whole block', () => {
    expect(blockWeeks('INTERMEDIATE')).toHaveLength(BLOCK_WEEKS)
  })

  it('climbs in effort week by week, then deloads', () => {
    expect(blockWeeks('INTERMEDIATE').map((week) => week.label)).toEqual([
      '3 RIR',
      '2 RIR',
      '2 RIR',
      '1 RIR',
      '0-1 RIR',
      'Deload',
    ])
  })

  it('never lets the RIR target rise mid-block', () => {
    const working = blockWeeks('INTERMEDIATE').filter((week) => !week.isDeload)
    const targets = working.map((week) => week.rirLow)
    expect(targets).toEqual([...targets].sort((a, b) => b - a))
  })

  it('backs the effort off again on the deload', () => {
    const deload = weekPrescription(6, 'INTERMEDIATE')
    expect(deload.isDeload).toBe(true)
    expect(deload.rirLow).toBeGreaterThan(weekPrescription(5, 'INTERMEDIATE').rirLow)
  })

  it('clamps a week index outside the block rather than throwing at the UI', () => {
    expect(weekPrescription(0, 'INTERMEDIATE').weekIndex).toBe(1)
    expect(weekPrescription(99, 'INTERMEDIATE').weekIndex).toBe(BLOCK_WEEKS)
  })
})

describe('setsForWeek', () => {
  it('leaves working weeks alone', () => {
    for (let week = 1; week <= 5; week += 1) expect(setsForWeek(4, week)).toBe(4)
  })

  it('roughly halves volume on the deload', () => {
    expect(setsForWeek(4, 6)).toBe(2)
    expect(setsForWeek(3, 6)).toBe(2)
  })

  it('never deloads a slot out of existence', () => {
    expect(setsForWeek(1, 6)).toBe(1)
  })
})

/** Three sets of 5-8 on a barbell in week 2, unless a test says otherwise. */
function progress(sets: PerformedSet[], overrides: Partial<ProgressionInput> = {}) {
  return progressExercise({
    sets,
    prescribedSets: sets.length,
    painLastTime: null,
    daysAway: 0,
    repRangeLow: 5,
    repRangeHigh: 8,
    week: weekPrescription(2, 'INTERMEDIATE'),
    equipment: 'BARBELL',
    unit: 'KG',
    gym: null,
    ...overrides,
  })
}

const set = (weight: number, reps: number, rir: number): PerformedSet => ({ weight, reps, rir })

describe('raising the load', () => {
  it('adds load once every set fills the range', () => {
    const verdict = progress([set(100, 8, 2), set(100, 8, 1), set(100, 8, 2)])

    expect(verdict.action).toBe('ADD_LOAD')
    expect(verdict.nextWeight).toBe(102.5)
    expect(verdict.nextRepTarget).toBe(5)
  })

  /**
   * Last week's sets were done to last week's effort. Judging them by this week's harder
   * target refused the increase to everyone who had followed the plan exactly.
   */
  it.each([2, 3, 4, 5])('honours an increase earned the week before week %i', (weekIndex) => {
    const { rirHigh } = weekPrescription(weekIndex - 1, 'INTERMEDIATE')
    const verdict = progress([set(100, 8, rirHigh), set(100, 8, rirHigh)], {
      week: weekPrescription(weekIndex, 'INTERMEDIATE'),
    })

    expect(verdict.action).toBe('ADD_LOAD')
  })

  it('adds load when the range was filled with reps to spare, because the weight is too light', () => {
    expect(progress([set(100, 8, 4), set(100, 8, 4)]).nextWeight).toBe(102.5)
  })

  it('refuses when one set fell short of the top', () => {
    const verdict = progress([set(100, 8, 2), set(100, 8, 2), set(100, 7, 1)])

    expect(verdict.action).toBe('ADD_REPS')
    expect(verdict.nextWeight).toBeUndefined()
  })

  it('aims for one more rep than the weakest set managed', () => {
    expect(progress([set(100, 7, 1), set(100, 6, 1)]).nextRepTarget).toBe(7)
  })

  it('uses the equipment’s own smallest jump', () => {
    expect(progress([set(60, 8, 1)], { equipment: 'MACHINE' }).nextWeight).toBe(65)
  })

  /**
   * Double progression compares like with like. A drop set at the top of the range used to
   * read as "every set filled the range" and add load off the heaviest set, prescribing a
   * weight the lifter had managed exactly once.
   */
  it('refuses to add load off the top set of a drop set', () => {
    const verdict = progress([set(100, 8, 1), set(60, 8, 1), set(60, 8, 1)])

    expect(verdict.action).toBe('HOLD')
    expect(verdict.nextWeight).toBeUndefined()
    expect(verdict.reason).toContain('not all at the same weight')
  })

  it('refuses to add load off one set when four were prescribed', () => {
    const verdict = progress([set(100, 8, 0)], { prescribedSets: 4 })

    expect(verdict.action).toBe('HOLD')
    expect(verdict.reason).toContain('1 of 4 sets logged')
  })

  it('adds the load the asked-for sets earned, whatever a set on top of them did', () => {
    const earned = [set(100, 8, 1), set(100, 8, 1), set(100, 8, 0)]
    expect(progress([...earned, set(100, 5, 0)], { prescribedSets: 3 }).action).toBe('ADD_LOAD')
    expect(progress([...earned, set(80, 12, 0)], { prescribedSets: 3 }).nextWeight).toBe(102.5)
  })

  it('does not let a set on top make up for one that fell short', () => {
    const short = [set(100, 8, 1), set(100, 8, 1), set(100, 6, 0)]
    expect(progress([...short, set(100, 8, 0)], { prescribedSets: 3 }).action).not.toBe('ADD_LOAD')
  })

  it('holds when nothing was logged', () => {
    expect(progress([]).action).toBe('HOLD')
  })
})

describe('lowering the load', () => {
  it('holds when only some sets dropped under the range', () => {
    const verdict = progress([set(100, 6, 0), set(100, 4, 0)])

    expect(verdict.action).toBe('HOLD')
    expect(verdict.reason).toContain('under 5 reps')
  })

  it('comes down to a load that fits when every set missed the range', () => {
    // 3 reps to failure at 100 is an estimated max of 110, and 5 reps at 2 RIR is 81% of it.
    const verdict = progress([set(100, 3, 0), set(100, 2, 0)])

    expect(verdict.action).toBe('LOWER_LOAD')
    expect(verdict.nextWeight).toBe(87.5)
    expect(verdict.nextRepTarget).toBe(5)
  })

  it('leaves the load alone when the sets were stopped early', () => {
    expect(progress([set(100, 4, 5), set(100, 4, 5)]).action).toBe('HOLD')
  })

  it('does not go back above a load the lifter already dropped to', () => {
    expect(progress([set(110, 4, 0), set(80, 4, 0)]).nextWeight).toBe(80)
  })

  it('has nothing to take off an unloaded lift', () => {
    expect(progress([set(0, 3, 0)], { equipment: 'BODYWEIGHT' }).action).toBe('HOLD')
  })

  it('never goes below the lightest load there is', () => {
    expect(progress([set(5, 1, 0)], { equipment: 'MACHINE' }).action).toBe('HOLD')
  })
})

/** What the first session of a new lift leaves behind once its weight has been found. */
describe('after a session that worked up to its weight', () => {
  it('opens on the weight it ended on, not the one it started on', () => {
    const verdict = progress([set(40, 8, 6), set(60, 6, 2), set(60, 6, 2)])

    expect(verdict.action).toBe('ADD_REPS')
    expect(verdict.nextWeight).toBe(60)
    expect(verdict.nextRepTarget).toBe(7)
  })

  it('does not raise a weight the whole session was not done at', () => {
    const verdict = progress([set(40, 8, 6), set(60, 8, 2), set(60, 8, 2)])

    expect(verdict.action).toBe('HOLD')
    expect(verdict.nextWeight).toBe(60)
    expect(verdict.reason).toContain('2 of 3 sets logged at this weight')
  })

  it('comes back down when the last weight was too much', () => {
    const verdict = progress([set(40, 8, 6), set(80, 3, 0), set(80, 2, 0)])

    expect(verdict.action).toBe('LOWER_LOAD')
    expect(verdict.nextWeight).toBe(70)
  })

  it('keeps that weight through a deload, and for a lift that hurt', () => {
    const sets = [set(40, 8, 6), set(60, 8, 2)]

    expect(progress(sets, { week: weekPrescription(6, 'INTERMEDIATE') }).nextWeight).toBe(60)
    expect(progress(sets, { painLastTime: 'NAMED' })).toMatchObject({
      action: 'HOLD',
      nextWeight: 60,
    })
  })

  it('leaves a session that only went down as it was', () => {
    expect(progress([set(100, 6, 1), set(80, 6, 1)]).nextWeight).toBeUndefined()
  })
})

/** What a session leaves behind when the first weight was too heavy and the lifter came down. */
describe('after a session that came down to its weight', () => {
  it('opens on the weight that fitted, not the one that did not', () => {
    const verdict = progress([set(42.5, 4, 0), set(37.5, 6, 2), set(37.5, 6, 2)])

    expect(verdict).toMatchObject({ action: 'ADD_REPS', nextWeight: 37.5, nextRepTarget: 7 })
  })

  it('waits for a whole session at that weight before going up again', () => {
    const verdict = progress([set(42.5, 4, 0), set(37.5, 8, 2), set(37.5, 8, 2)])

    expect(verdict).toMatchObject({ action: 'HOLD', nextWeight: 37.5 })
  })

  it('stays at the heavier weight when only a tired last set missed it', () => {
    const verdict = progress([set(42.5, 6, 1), set(42.5, 4, 0), set(37.5, 6, 2)])

    expect(verdict.action).toBe('HOLD')
    expect(verdict.nextWeight).toBeUndefined()
  })

  it('never raises it for a lift that hurt', () => {
    const verdict = progress([set(42.5, 4, 0), set(37.5, 6, 2)], { painLastTime: 'NAMED' })

    expect(verdict).toMatchObject({ action: 'HOLD', nextWeight: 37.5, nextRepTarget: 6 })
  })
})

describe('after a long break', () => {
  const filled = [set(100, 8, 2), set(100, 8, 2), set(100, 8, 2)]

  it('starts below what was lifted, whatever that session had earned', () => {
    expect(progress(filled, { daysAway: 21 })).toMatchObject({
      action: 'LOWER_LOAD',
      nextWeight: 90,
      nextRepTarget: 5,
    })
    expect(progress(filled, { daysAway: 40 }).nextWeight).toBe(85)
    expect(progress(filled, { daysAway: 90 }).nextWeight).toBe(80)
  })

  it('changes nothing for two weeks or less', () => {
    expect(progress(filled, { daysAway: 14 })).toEqual(progress(filled))
  })

  it('starts below the weight a missed session had already come down to', () => {
    expect(progress([set(100, 3, 0)], { daysAway: 21 }).nextWeight).toBe(80)
  })

  it('goes by the weight the session settled on', () => {
    const verdict = progress([set(40, 8, 6), set(60, 6, 2), set(60, 6, 2)], { daysAway: 21 })
    expect(verdict.nextWeight).toBe(55)
  })

  it('keeps a light weight when a step down would take off far more, and does not claim otherwise', () => {
    const verdict = progress([set(10, 8, 2)], { equipment: 'DUMBBELL', daysAway: 21 })
    expect(verdict).toMatchObject({ action: 'HOLD', nextWeight: 10, nextRepTarget: 5 })
    expect(verdict.reason).not.toContain('lighter')
  })

  it('eases the reps of an unloaded lift', () => {
    const verdict = progress([set(0, 8, 0)], { equipment: 'BODYWEIGHT', daysAway: 21 })
    expect(verdict).toMatchObject({ action: 'HOLD', nextWeight: 0, nextRepTarget: 5 })
  })

  it('still says that a lift hurt', () => {
    const verdict = progress(filled, { daysAway: 21, painLastTime: 'NAMED' })
    expect(verdict.nextWeight).toBe(90)
    expect(verdict.reason).toContain('This lift hurt last time')
  })
})

describe('what overrides the reps', () => {
  it.each([
    ['earned an increase', [set(100, 8, 0)]],
    ['missed the range', [set(100, 2, 0)]],
  ])('keeps the load through the deload after a week that %s', (_case, sets) => {
    const verdict = progress(sets, { week: weekPrescription(6, 'INTERMEDIATE') })

    expect(verdict.action).toBe('HOLD')
    expect(verdict.nextWeight).toBeUndefined()
  })

  it('adds neither load nor reps to a lift that hurt', () => {
    const filled = progress([set(100, 8, 2)], { painLastTime: 'NAMED' })
    expect(filled.action).toBe('HOLD')
    expect(filled.nextRepTarget).toBe(8)

    const partway = progress([set(100, 6, 2)], { painLastTime: 'NAMED' })
    expect(partway.action).toBe('HOLD')
    expect(partway.nextRepTarget).toBe(6)
  })

  it('holds a lift that may have hurt, and does not claim that it did', () => {
    const verdict = progress([set(100, 8, 2)], { painLastTime: 'POSSIBLE' })
    expect(verdict.action).toBe('HOLD')
    expect(verdict.nextWeight).toBeUndefined()
    expect(verdict.reason).toContain('may be why')
  })

  it('still lowers a lift that hurt and was too heavy', () => {
    expect(progress([set(100, 3, 0)], { painLastTime: 'NAMED' }).action).toBe('LOWER_LOAD')
  })
})

/**
 * Lifters who do what they are told for three blocks. Each stops a set at the week's RIR or at
 * the top of the range, and logs it honestly.
 *
 * Single verdicts all looked right while the load never moved for someone following the plan,
 * so what is checked here is where the bar ends up.
 */
describe('three blocks of following the plan', () => {
  const PLANNED_SETS = 4
  const WEEKLY_GAIN = 1.005

  function train({ start, fade }: { start: number; fade: number }): number[] {
    const loads: number[] = []
    let load = start
    let last: PerformedSet[] = []

    for (let elapsed = 0; elapsed < BLOCK_WEEKS * 3; elapsed += 1) {
      const week = weekPrescription((elapsed % BLOCK_WEEKS) + 1, 'INTERMEDIATE')
      if (elapsed > 0) {
        load = progress(last, { week, prescribedSets: PLANNED_SETS }).nextWeight ?? load
      }
      loads.push(load)
      // The caller passes over the deload, so the week before it is still "last time" after it.
      if (week.isDeload) continue

      const oneRepMax = 136.7 * WEEKLY_GAIN ** elapsed
      last = Array.from({ length: PLANNED_SETS }, (_, index) => {
        const toFailure = Math.max(1, Math.floor(30 * (oneRepMax / load - 1) - fade * index))
        const reps = Math.max(1, Math.min(8, toFailure - week.rirHigh))
        return set(load, reps, toFailure - reps)
      })
    }
    return loads
  }

  it.each([
    ['starts at the right load', { start: 100, fade: 0 }],
    ['loses reps from set to set', { start: 100, fade: 0.5 }],
    ['starts far too light', { start: 80, fade: 0.5 }],
    ['starts far too heavy', { start: 125, fade: 0.5 }],
  ])('ends near the load they can handle when a lifter %s', (_case, lifter) => {
    const final = train(lifter).at(-1)
    expect(final).toBeGreaterThanOrEqual(107.5)
    expect(final).toBeLessThanOrEqual(117.5)
  })

  it('never changes the load going into a deload', () => {
    const loads = train({ start: 80, fade: 0.5 })
    for (const deload of [5, 11, 17]) expect(loads[deload]).toBe(loads[deload - 1])
  })
})

describe('with the weights the gym has', () => {
  const gym = { dumbbells: [5, 10, 15, 20], plates: [20, 10, 5, 2.5] }
  const dumbbells = { equipment: 'DUMBBELL', repRangeLow: 8, repRangeHigh: 12, gym } as const
  const three = (weight: number, reps: number, rir = 2) => [
    set(weight, reps, rir),
    set(weight, reps, rir),
    set(weight, reps, rir),
  ]

  it('asks for more reps while the next one is too big a jump, and says why', () => {
    const verdict = progress(three(10, 12), dumbbells)
    expect(verdict).toMatchObject({ action: 'ADD_REPS', nextRepTarget: 13 })
    expect(verdict.nextWeight).toBeUndefined()
    expect(verdict.reason).toContain('15 kg')
  })

  it('goes up once the sets say the next one fits', () => {
    expect(progress(three(10, 28), dumbbells)).toMatchObject({
      action: 'ADD_LOAD',
      nextWeight: 15,
      nextRepTarget: 8,
    })
  })

  it('keeps adding reps at the heaviest there is, up to a limit', () => {
    expect(progress(three(20, 12), dumbbells)).toMatchObject({
      action: 'ADD_REPS',
      nextRepTarget: 13,
      reason: expect.stringContaining('heaviest'),
    })
    expect(progress(three(20, 31), dumbbells)).toMatchObject({ action: 'HOLD', nextRepTarget: 30 })
  })

  it('comes down to a weight on the list', () => {
    expect(progress(three(15, 6, 0), dumbbells)).toMatchObject({
      action: 'LOWER_LOAD',
      nextWeight: 10,
    })
  })

  it('moves a weight that is not on the list down to one that is', () => {
    expect(progress(three(12.5, 9), dumbbells)).toMatchObject({
      action: 'HOLD',
      nextWeight: 10,
      reason: 'Your gym has no 12.5 kg, so this is the next one down.',
    })
    expect(progress(three(12.5, 9), { ...dumbbells, painLastTime: 'NAMED' })).toMatchObject({
      nextWeight: 10,
      reason: expect.stringContaining('hurt'),
    })
    expect(progress(three(42.5, 6), { gym })).toMatchObject({ nextWeight: 40 })
  })

  it('comes back from a break on a weight from the list', () => {
    expect(progress(three(20, 12), { ...dumbbells, daysAway: 60 })).toMatchObject({
      action: 'LOWER_LOAD',
      nextWeight: 15,
    })
  })

  it('never raises a lift that hurt, even to reach the list', () => {
    const verdict = progress(three(3, 12), { ...dumbbells, painLastTime: 'NAMED' })
    expect(verdict.action).toBe('HOLD')
    expect(verdict.nextWeight ?? 3).toBe(3)
  })
})
