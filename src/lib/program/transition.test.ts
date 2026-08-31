import { describe, expect, it } from 'vitest'
import { blockTransitionOptions, EXERCISE_ROTATION_WARNING } from './transition'

const options = (currentWeek: number, isEmergency = false) =>
  blockTransitionOptions({ currentWeek, totalWeeks: 6, isEmergency })

const recommended = (currentWeek: number, isEmergency = false) =>
  options(currentWeek, isEmergency).find((option) => option.isRecommended)?.kind

describe('blockTransitionOptions', () => {
  it('always offers all four paths', () => {
    expect(options(3).map((option) => option.kind)).toEqual([
      'FINISH_BLOCK',
      'SWAP_ACCESSORIES',
      'DELOAD_THEN_REBUILD',
      'EMERGENCY_REBUILD',
    ])
  })

  it('recommends exactly one', () => {
    for (let week = 1; week <= 6; week += 1) {
      expect(options(week).filter((option) => option.isRecommended)).toHaveLength(1)
    }
  })

  it('recommends finishing when the block is nearly over', () => {
    expect(recommended(4)).toBe('FINISH_BLOCK')
    expect(recommended(5)).toBe('FINISH_BLOCK')
  })

  it('does not tell someone in week one to wait two months', () => {
    expect(recommended(1)).toBe('SWAP_ACCESSORIES')
    expect(options(1)[0]?.consequence).toContain('long time to wait')
  })

  it('an injury overrides where they are in the block', () => {
    expect(recommended(5, true)).toBe('EMERGENCY_REBUILD')
  })

  it('never recommends throwing the block away for a fresh start', () => {
    for (let week = 1; week <= 6; week += 1) {
      expect(recommended(week)).not.toBe('DELOAD_THEN_REBUILD')
    }
  })

  it('says what each path costs, not what it offers', () => {
    for (const option of options(2)) {
      expect(option.consequence.length).toBeGreaterThan(20)
    }
  })
})

describe('the rotation warning', () => {
  it('names the one pattern that clearly backfires', () => {
    expect(EXERCISE_ROTATION_WARNING).toContain('unreadable progression')
  })
})
