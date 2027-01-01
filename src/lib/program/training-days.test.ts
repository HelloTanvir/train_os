import { describe, expect, it } from 'vitest'
import {
  hasBackToBackDays,
  inWeekOrder,
  missedTrainingDays,
  trainingDayAfter,
} from './training-days'

const MON_WED_FRI = [1, 3, 5]
/** January 2027, where the 4th is a Monday. Local time, as the phone sees it. */
const january = (date: number, hour = 12) => new Date(2027, 0, date, hour)

describe('the next training day', () => {
  it('is after today, even when today is one', () => {
    expect(trainingDayAfter(MON_WED_FRI, january(4))).toBe(3)
    expect(trainingDayAfter(MON_WED_FRI, january(5))).toBe(3)
  })

  it('goes round the weekend', () => {
    expect(trainingDayAfter(MON_WED_FRI, january(8))).toBe(1)
    expect(trainingDayAfter([0, 3], january(9))).toBe(0)
  })

  it('is nothing when no days were chosen', () => {
    expect(trainingDayAfter([], january(4))).toBeUndefined()
  })
})

describe('missed training days', () => {
  it('counts none while every one was trained', () => {
    expect(missedTrainingDays(MON_WED_FRI, january(8), january(11))).toBe(0)
  })

  it('does not take a long planned break for a missed workout', () => {
    // Monday to Wednesday, then five days off. The rate alone would call this one missed.
    expect(missedTrainingDays([1, 2, 3], january(6), january(11))).toBe(0)
  })

  it('lets a workout be a day late', () => {
    expect(missedTrainingDays(MON_WED_FRI, january(4), january(7))).toBe(0)
    expect(missedTrainingDays(MON_WED_FRI, january(4), january(8))).toBe(1)
  })

  it('lets a workout be a day early', () => {
    expect(missedTrainingDays(MON_WED_FRI, january(5), january(8))).toBe(0)
  })

  it('counts every one in a longer gap', () => {
    // Wednesday, Friday, Monday and Wednesday. Friday the 15th is today.
    expect(missedTrainingDays(MON_WED_FRI, january(4), january(15))).toBe(4)
  })

  it('goes by the date, not by 24 hours', () => {
    expect(missedTrainingDays(MON_WED_FRI, january(4, 23), january(8, 1))).toBe(1)
    expect(missedTrainingDays(MON_WED_FRI, january(4, 1), january(7, 23))).toBe(0)
  })

  it('copes with a clock that moved backwards', () => {
    expect(missedTrainingDays(MON_WED_FRI, january(15), january(4))).toBe(0)
  })
})

it('sees days that touch, across the weekend too', () => {
  expect(hasBackToBackDays([1, 2, 5])).toBe(true)
  expect(hasBackToBackDays([0, 1])).toBe(true)
  expect(hasBackToBackDays([6, 0])).toBe(true)
  expect(hasBackToBackDays(MON_WED_FRI)).toBe(false)
})

it('reads a week from Monday', () => {
  expect(inWeekOrder([0, 5, 1])).toEqual([1, 5, 0])
})
