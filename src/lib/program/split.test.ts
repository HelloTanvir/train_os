import { describe, expect, it } from 'vitest'
import { BUDGETED_MUSCLES } from '@/lib/validation/domain'
import { exposuresPerWeek, selectSplit, undertrainedMuscles } from './split'
import { SPLIT_BY_DAYS } from './templates'

const DAY_COUNTS = [3, 4, 5, 6] as const

describe('selectSplit', () => {
  it.each(DAY_COUNTS)('gives %i days the split the table specifies', (days) => {
    expect(selectSplit(days)).toBe(SPLIT_BY_DAYS[days])
  })

  it.each(DAY_COUNTS)('produces exactly %i training days', (days) => {
    expect(selectSplit(days).days).toHaveLength(days)
  })
})

describe('the two-exposure invariant', () => {
  it.each(DAY_COUNTS)('holds for the %i-day split', (days) => {
    expect(undertrainedMuscles(SPLIT_BY_DAYS[days].days)).toEqual([])
  })

  it.each(DAY_COUNTS)('leaves no budgeted muscle untrained at %i days', (days) => {
    const exposures = exposuresPerWeek(SPLIT_BY_DAYS[days].days)
    const untouched = BUDGETED_MUSCLES.filter((muscle) => !exposures.has(muscle))
    expect(untouched).toEqual([])
  })
})

describe('exposuresPerWeek', () => {
  it('counts a muscle once per day however many slots hit it', () => {
    // Upper A presses horizontally, presses vertically and curls: three slots touch the
    // triceps or biceps, but that is still one day of exposure each.
    const exposures = exposuresPerWeek(['upperA'])
    expect(exposures.get('TRICEPS')).toBe(1)
    expect(exposures.get('BICEPS')).toBe(1)
  })

  it('counts secondary stimulus, not just the primary muscle', () => {
    // A push day has no direct triceps compound as its anchor, but pressing trains them.
    expect(exposuresPerWeek(['pushA']).get('TRICEPS')).toBe(1)
    expect(exposuresPerWeek(['legsB']).get('GLUTES')).toBe(1)
  })
})
