import { describe, expect, it } from 'vitest'
import { SECONDARY_SET_FRACTION } from '@/lib/training/volume'
import type { CatalogueExercise } from './catalogue'
import type { ComposedDay } from './compose'
import { countWeeklySets } from './ledger'

function slot(
  exercise: Partial<CatalogueExercise> & Pick<CatalogueExercise, 'primaryMuscle'>,
  targetSets: number,
) {
  return {
    order: 0,
    role: 'ISOLATION' as const,
    targetSets,
    repRangeLow: 8,
    repRangeHigh: 12,
    restSeconds: 90,
    supersetGroup: null,
    hasDropSet: false,
    exercise: {
      id: 'x',
      slug: 'x',
      name: 'X',
      movementPattern: 'HORIZONTAL_PRESS' as const,
      secondaryMuscles: [],
      equipment: 'BARBELL' as const,
      fatigueCost: 2,
      isUnilateral: false,
      isStretchBiased: false,
      source: 'CORE' as const,
      defaultRepLow: 8,
      defaultRepHigh: 12,
      ...exercise,
    },
  }
}

const day = (slots: ReturnType<typeof slot>[]): ComposedDay => ({
  key: 'pushA',
  name: 'Push A',
  dayIndex: 0,
  slots,
})

describe('fractional set counting', () => {
  it('counts a set fully for the muscle it directly trains', () => {
    const counts = countWeeklySets([day([slot({ primaryMuscle: 'CHEST' }, 4)])])
    expect(counts.get('CHEST')).toEqual({ direct: 4, fractional: 0 })
  })

  it('counts half a set for each muscle that only assists', () => {
    const counts = countWeeklySets([
      day([slot({ primaryMuscle: 'CHEST', secondaryMuscles: ['TRICEPS', 'FRONT_DELT'] }, 4)]),
    ])

    expect(counts.get('TRICEPS')?.fractional).toBe(4 * SECONDARY_SET_FRACTION)
    expect(counts.get('FRONT_DELT')?.fractional).toBe(4 * SECONDARY_SET_FRACTION)
  })

  it('keeps direct and assisted volume apart, because they are not the same thing', () => {
    const counts = countWeeklySets([
      day([
        slot({ primaryMuscle: 'CHEST', secondaryMuscles: ['TRICEPS'] }, 4),
        slot({ primaryMuscle: 'TRICEPS' }, 3),
      ]),
    ])

    expect(counts.get('TRICEPS')).toEqual({ direct: 3, fractional: 2 })
  })

  it('ignores muscles that carry no weekly budget', () => {
    const counts = countWeeklySets([
      day([slot({ primaryMuscle: 'BACK', secondaryMuscles: ['LOWER_BACK', 'BICEPS'] }, 4)]),
    ])

    expect(counts.has('LOWER_BACK' as never)).toBe(false)
    expect(counts.get('BICEPS')?.fractional).toBe(2)
  })

  it('starts every budgeted muscle at zero rather than leaving it absent', () => {
    const counts = countWeeklySets([])
    expect(counts.get('CALVES')).toEqual({ direct: 0, fractional: 0 })
  })
})
