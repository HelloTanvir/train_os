import { describe, expect, it } from 'vitest'
import { BUDGETED_MUSCLES } from '@/lib/validation/domain'
import {
  DEFAULT_MUSCLE_BUDGETS,
  DEPRIORITISED_PENALTY_SETS,
  PRIORITY_BONUS_SETS,
  weeklyTargets,
} from './budget'

const sets = (priorities: Parameters<typeof weeklyTargets>[1], muscle: 'CHEST' | 'BACK' | 'ABS') =>
  weeklyTargets(DEFAULT_MUSCLE_BUDGETS, priorities, 'INTERMEDIATE').get(muscle)?.weeklySets

describe('DEFAULT_MUSCLE_BUDGETS', () => {
  it('covers every budgeted muscle', () => {
    expect(Object.keys(DEFAULT_MUSCLE_BUDGETS).sort()).toEqual([...BUDGETED_MUSCLES].sort())
  })

  it.each(BUDGETED_MUSCLES)('orders floor, target and ceiling for %s', (muscle) => {
    const { floor, target, ceiling } = DEFAULT_MUSCLE_BUDGETS[muscle]
    expect(floor).toBeLessThanOrEqual(target)
    expect(target).toBeLessThanOrEqual(ceiling)
  })

  it.each(BUDGETED_MUSCLES)('leaves room to prioritise %s without hitting the ceiling', (m) => {
    const { target, ceiling } = DEFAULT_MUSCLE_BUDGETS[m]
    expect(target + PRIORITY_BONUS_SETS).toBeLessThanOrEqual(ceiling)
  })
})

describe('weeklyTargets with no priority', () => {
  it('gives every muscle its plain target', () => {
    const targets = weeklyTargets(DEFAULT_MUSCLE_BUDGETS, [], 'INTERMEDIATE')
    for (const muscle of BUDGETED_MUSCLES) {
      expect(targets.get(muscle)?.weeklySets).toBe(DEFAULT_MUSCLE_BUDGETS[muscle].target)
      expect(targets.get(muscle)?.adjustment).toBe('UNCHANGED')
    }
  })
})

describe('weeklyTargets with one priority', () => {
  it('adds five sets to the priority muscle', () => {
    expect(sets(['CHEST'], 'CHEST')).toBe(DEFAULT_MUSCLE_BUDGETS.CHEST.target + PRIORITY_BONUS_SETS)
  })

  it('takes two from everything else', () => {
    expect(sets(['CHEST'], 'BACK')).toBe(
      DEFAULT_MUSCLE_BUDGETS.BACK.target - DEPRIORITISED_PENALTY_SETS,
    )
  })

  it('marks the trade so the program page can show it', () => {
    const targets = weeklyTargets(DEFAULT_MUSCLE_BUDGETS, ['CHEST'], 'INTERMEDIATE')
    expect(targets.get('CHEST')).toMatchObject({ isPriority: true, adjustment: 'RAISED' })
    expect(targets.get('BACK')).toMatchObject({ isPriority: false, adjustment: 'LOWERED' })
  })

  it('never drops a muscle below its floor', () => {
    // Abs sit two above their floor, so the full penalty would take them under it.
    expect(sets(['CHEST'], 'ABS')).toBe(DEFAULT_MUSCLE_BUDGETS.ABS.floor)
    expect(sets(['CHEST'], 'ABS')).toBeGreaterThanOrEqual(DEFAULT_MUSCLE_BUDGETS.ABS.floor)
  })

  it('reports no adjustment for a muscle already sitting on its floor', () => {
    const budgets = { ...DEFAULT_MUSCLE_BUDGETS, ABS: { floor: 8, target: 8, ceiling: 14 } }
    expect(weeklyTargets(budgets, ['CHEST'], 'INTERMEDIATE').get('ABS')?.adjustment).toBe(
      'UNCHANGED',
    )
  })
})

describe('weeklyTargets with two priorities', () => {
  it('raises both and lowers the rest once, not twice', () => {
    const targets = weeklyTargets(
      DEFAULT_MUSCLE_BUDGETS,
      ['SIDE_DELT', 'HAMSTRINGS'],
      'INTERMEDIATE',
    )

    expect(targets.get('SIDE_DELT')?.weeklySets).toBe(
      DEFAULT_MUSCLE_BUDGETS.SIDE_DELT.target + PRIORITY_BONUS_SETS,
    )
    expect(targets.get('HAMSTRINGS')?.weeklySets).toBe(
      DEFAULT_MUSCLE_BUDGETS.HAMSTRINGS.target + PRIORITY_BONUS_SETS,
    )
    expect(targets.get('CHEST')?.weeklySets).toBe(
      DEFAULT_MUSCLE_BUDGETS.CHEST.target - DEPRIORITISED_PENALTY_SETS,
    )
  })
})

describe('the ceiling clamp', () => {
  it('caps a priority raise that would exceed what is recoverable', () => {
    const budgets = { ...DEFAULT_MUSCLE_BUDGETS, CHEST: { floor: 8, target: 14, ceiling: 16 } }
    const chest = weeklyTargets(budgets, ['CHEST'], 'INTERMEDIATE').get('CHEST')

    expect(chest?.weeklySets).toBe(16)
    expect(chest?.adjustment).toBe('CAPPED')
  })
})
