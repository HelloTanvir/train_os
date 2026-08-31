import { describe, expect, it } from 'vitest'
import { BLOCK_WEEKS } from './generate'
import { blockWeeks, progressExercise, setsForWeek, weekPrescription } from './progression'

describe('the block ramp', () => {
  it('runs for the whole block', () => {
    expect(blockWeeks()).toHaveLength(BLOCK_WEEKS)
  })

  it('climbs in effort week by week, then deloads', () => {
    expect(blockWeeks().map((week) => week.label)).toEqual([
      '3 RIR',
      '2 RIR',
      '2 RIR',
      '1 RIR',
      '0-1 RIR',
      'Deload',
    ])
  })

  it('never lets the RIR target rise mid-block', () => {
    const working = blockWeeks().filter((week) => !week.isDeload)
    const targets = working.map((week) => week.rirLow)
    expect(targets).toEqual([...targets].sort((a, b) => b - a))
  })

  it('backs the effort off again on the deload', () => {
    const deload = weekPrescription(6)
    expect(deload.isDeload).toBe(true)
    expect(deload.rirLow).toBeGreaterThan(weekPrescription(5).rirLow)
  })

  it('clamps a week index outside the block rather than throwing at the UI', () => {
    expect(weekPrescription(0).weekIndex).toBe(1)
    expect(weekPrescription(99).weekIndex).toBe(BLOCK_WEEKS)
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

const barbell = { equipment: 'BARBELL' as const, unit: 'KG' as const }

describe('double progression', () => {
  it('adds load once every set fills the range at the target effort', () => {
    const verdict = progressExercise({
      sets: [
        { weight: 100, reps: 8, rir: 2 },
        { weight: 100, reps: 8, rir: 1 },
        { weight: 100, reps: 8, rir: 2 },
      ],
      repRangeLow: 5,
      repRangeHigh: 8,
      targetRir: 2,
      ...barbell,
    })

    expect(verdict.action).toBe('ADD_LOAD')
    expect(verdict.nextWeight).toBe(102.5)
    expect(verdict.nextRepTarget).toBe(5)
  })

  it('refuses to add load when one set fell short of the top', () => {
    const verdict = progressExercise({
      sets: [
        { weight: 100, reps: 8, rir: 2 },
        { weight: 100, reps: 8, rir: 2 },
        { weight: 100, reps: 7, rir: 1 },
      ],
      repRangeLow: 5,
      repRangeHigh: 8,
      targetRir: 2,
      ...barbell,
    })

    expect(verdict.action).toBe('ADD_REPS')
    expect(verdict.nextWeight).toBeUndefined()
  })

  it('refuses to add load when the range was filled only by leaving reps in reserve', () => {
    const verdict = progressExercise({
      sets: [
        { weight: 100, reps: 8, rir: 4 },
        { weight: 100, reps: 8, rir: 4 },
      ],
      repRangeLow: 5,
      repRangeHigh: 8,
      targetRir: 2,
      ...barbell,
    })

    expect(verdict.action).toBe('ADD_REPS')
  })

  it('aims for one more rep than the weakest set managed', () => {
    const verdict = progressExercise({
      sets: [
        { weight: 100, reps: 7, rir: 1 },
        { weight: 100, reps: 6, rir: 1 },
      ],
      repRangeLow: 5,
      repRangeHigh: 8,
      targetRir: 2,
      ...barbell,
    })

    expect(verdict.nextRepTarget).toBe(7)
  })

  it('holds the weight when a set dropped under the bottom of the range', () => {
    const verdict = progressExercise({
      sets: [
        { weight: 100, reps: 6, rir: 0 },
        { weight: 100, reps: 4, rir: 0 },
      ],
      repRangeLow: 5,
      repRangeHigh: 8,
      targetRir: 1,
      ...barbell,
    })

    expect(verdict.action).toBe('HOLD')
    expect(verdict.reason).toContain('under 5 reps')
  })

  it('uses the equipment’s own smallest jump', () => {
    const machine = progressExercise({
      sets: [{ weight: 60, reps: 12, rir: 1 }],
      repRangeLow: 8,
      repRangeHigh: 12,
      targetRir: 2,
      equipment: 'MACHINE',
      unit: 'KG',
    })

    expect(machine.nextWeight).toBe(65)
  })

  it('holds when nothing was logged', () => {
    const verdict = progressExercise({
      sets: [],
      repRangeLow: 8,
      repRangeHigh: 12,
      targetRir: 2,
      ...barbell,
    })

    expect(verdict.action).toBe('HOLD')
  })
})
