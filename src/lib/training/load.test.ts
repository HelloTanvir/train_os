import { describe, expect, it } from 'vitest'
import {
  convertLoad,
  loadIncrement,
  nextLoad,
  roundDownToIncrement,
  roundToIncrement,
} from './load'

describe('loadIncrement', () => {
  it('uses a pair of the smallest plates for a barbell', () => {
    expect(loadIncrement('BARBELL', 'KG')).toBe(2.5)
    expect(loadIncrement('BARBELL', 'LB')).toBe(5)
  })

  it('uses the coarser stack step for machines', () => {
    expect(loadIncrement('MACHINE', 'KG')).toBe(5)
  })
})

describe('roundToIncrement', () => {
  it('snaps to the nearest step', () => {
    expect(roundToIncrement(93, 2.5)).toBe(92.5)
    expect(roundToIncrement(94, 2.5)).toBe(95)
  })

  it('leaves a load already on the grid alone', () => {
    expect(roundToIncrement(92.5, 2.5)).toBe(92.5)
  })

  it('does not leak floating point noise', () => {
    expect(roundToIncrement(0.1 + 0.2, 0.1)).toBe(0.3)
  })
})

describe('roundDownToIncrement', () => {
  it('never rounds up', () => {
    expect(roundDownToIncrement(94.9, 2.5)).toBe(92.5)
    expect(roundDownToIncrement(95, 2.5)).toBe(95)
  })
})

describe('nextLoad', () => {
  it('adds one increment', () => {
    expect(nextLoad(92.5, 'BARBELL', 'KG')).toBe(95)
    expect(nextLoad(135, 'BARBELL', 'LB')).toBe(140)
  })

  it('snaps a hand-typed load onto the grid rather than off it', () => {
    expect(nextLoad(93, 'BARBELL', 'KG')).toBe(95)
  })

  it('adds the coarser step on a machine', () => {
    expect(nextLoad(60, 'MACHINE', 'KG')).toBe(65)
  })
})

describe('convertLoad', () => {
  it('gives back the round number a converted load came from', () => {
    expect(convertLoad(102.06, 'KG', 'LB')).toBe(225)
    expect(convertLoad(45.36, 'KG', 'LB')).toBe(100)
    expect(convertLoad(220.46, 'LB', 'KG')).toBe(100)
  })

  it('leaves a load in its own unit alone', () => {
    expect(convertLoad(61.3, 'KG', 'KG')).toBe(61.3)
  })
})
