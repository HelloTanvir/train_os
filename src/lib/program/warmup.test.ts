import { describe, expect, it } from 'vitest'
import { fullCatalogue } from '@test/fixtures/catalogue'
import type { Equipment, Muscle, SlotRole } from '@/lib/validation/domain'
import { generateProgram } from './generate'
import { DEFAULT_CONSTRAINTS } from './defaults'
import { warmupRamps, warmupSets, type WarmupRamp } from './warmup'

const lift = (
  role: SlotRole,
  primaryMuscle: Muscle,
  { equipment = 'BARBELL', also = [] }: { equipment?: Equipment; also?: Muscle[] } = {},
) => ({ role, exercise: { equipment, primaryMuscle, secondaryMuscles: also } })

describe('which lifts get a warm-up', () => {
  it('gives the first main lift the longest ramp and later ones a shorter one', () => {
    expect(warmupRamps([lift('ANCHOR', 'CHEST'), lift('ANCHOR', 'BACK')])).toEqual([
      'FIRST_MAIN',
      'LATER_MAIN',
    ])
  })

  it('warms up a secondary lift only when its target muscle has not worked yet', () => {
    expect(
      warmupRamps([
        lift('ANCHOR', 'CHEST', { also: ['FRONT_DELT'] }),
        lift('SECONDARY', 'FRONT_DELT'),
        lift('SECONDARY', 'BACK'),
        lift('SECONDARY', 'BACK'),
      ]),
    ).toEqual(['FIRST_MAIN', null, 'SECONDARY', null])
  })

  it('skips isolation, bodyweight and band lifts', () => {
    expect(
      warmupRamps([
        lift('ANCHOR', 'BACK', { equipment: 'BODYWEIGHT' }),
        lift('SECONDARY', 'GLUTES', { equipment: 'BAND' }),
        lift('ISOLATION', 'BICEPS'),
      ]),
    ).toEqual([null, null, null])
  })

  it('gives the longest ramp to the first main lift that has a weight', () => {
    expect(
      warmupRamps([lift('ANCHOR', 'BACK', { equipment: 'BODYWEIGHT' }), lift('ANCHOR', 'CHEST')]),
    ).toEqual([null, 'FIRST_MAIN'])
  })

  it('never opens a generated day with an unprepared weighted main lift', () => {
    for (const daysPerWeek of [2, 3, 4, 5, 6] as const) {
      const program = generateProgram({
        constraints: { ...DEFAULT_CONSTRAINTS, daysPerWeek },
        catalogue: fullCatalogue(),
      })
      for (const { slots } of program.days) {
        const ramps = warmupRamps(slots)
        slots.forEach(({ role, exercise }, index) => {
          if (role !== 'ANCHOR' || exercise.equipment === 'BODYWEIGHT') return
          expect(ramps[index]).not.toBeNull()
        })
      }
    }
  })
})

describe('the warm-up sets themselves', () => {
  const sets = (ramp: WarmupRamp, weight: number, overrides = {}) =>
    warmupSets(ramp, weight, {
      equipment: 'BARBELL',
      unit: 'KG',
      gym: null,
      bar: 20,
      ...overrides,
    }).map((set) => `${set.weight}x${set.reps}`)

  it('climbs towards the working weight', () => {
    expect(sets('FIRST_MAIN', 100)).toEqual(['50x8', '70x4', '85x2'])
    expect(sets('LATER_MAIN', 100)).toEqual(['60x5', '80x2'])
    expect(sets('SECONDARY', 100)).toEqual(['60x6'])
    expect(sets(null, 100)).toEqual([])
  })

  it('rounds to what the equipment allows, in either unit', () => {
    expect(sets('FIRST_MAIN', 225, { unit: 'LB', bar: 45 })).toEqual(['115x8', '160x4', '190x2'])
    expect(sets('FIRST_MAIN', 40, { equipment: 'MACHINE' })).toEqual(['20x8', '30x4', '35x2'])
  })

  it('uses weights the gym has, and drops steps that land on the same one', () => {
    const gym = { dumbbells: [10, 20, 30], plates: [20, 10, 5] }
    expect(sets('FIRST_MAIN', 30, { gym, equipment: 'DUMBBELL' })).toEqual(['20x8'])
    expect(sets('FIRST_MAIN', 100, { gym })).toEqual(['50x8', '70x4', '90x2'])
  })

  it('never goes below the bar, and drops a set that repeats the one before', () => {
    expect(sets('FIRST_MAIN', 30)).toEqual(['20x8', '25x2'])
    expect(sets('FIRST_MAIN', 30, { bar: 10 })).toEqual(['15x8', '20x4', '25x2'])
  })

  it('has nothing to offer when the work is no heavier than the lightest load', () => {
    expect(sets('FIRST_MAIN', 20)).toEqual([])
    expect(sets('FIRST_MAIN', 15)).toEqual([])
    expect(sets('FIRST_MAIN', 2.5, { equipment: 'DUMBBELL' })).toEqual([])
  })
})
