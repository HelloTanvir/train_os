import { describe, expect, it } from 'vitest'
import { BUDGETED_MUSCLES } from '@/lib/validation/domain'
import {
  exposuresPerWeek,
  missingRequiredPatterns,
  selectSplit,
  undertrainedMuscles,
} from './split'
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

describe('§7.6 weekly pattern coverage', () => {
  /**
   * The two-exposure invariant does not imply this. The five-day split paired two squat-led
   * leg days and passed every muscle check while containing no hip hinge at all — no
   * deadlift, no RDL, no hip thrust — and the ledger blamed the resulting shortfall on the
   * calendar.
   */
  it.each(DAY_COUNTS)('the %i-day split contains every required pattern', (days) => {
    expect(missingRequiredPatterns(SPLIT_BY_DAYS[days].days)).toEqual([])
  })

  it('refuses to hand back a split that is missing one', () => {
    expect(missingRequiredPatterns(['upperA', 'pushA'])).toContain('HINGE')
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
