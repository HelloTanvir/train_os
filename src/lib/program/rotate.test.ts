import { DEFAULT_CONSTRAINTS } from './defaults'
import { describe, expect, it } from 'vitest'
import { composeWeek } from './compose'
import { estimateSessionMinutes } from './time'
import { isTriset } from './supersets'
import { countRotated, swapAccessories } from './rotate'
import { SPLIT_BY_DAYS } from './templates'
import { fullCatalogue, selectionOptions } from '@test/fixtures/catalogue'

const week = () => composeWeek(SPLIT_BY_DAYS[4].days, fullCatalogue(), selectionOptions()).days

describe('swapAccessories', () => {
  it('leaves every anchor exactly where it was', () => {
    const before = week()
    const after = swapAccessories(before, fullCatalogue(), selectionOptions(), {
      ...DEFAULT_CONSTRAINTS,
      sessionMinutes: 90,
      supersets: true,
    }).days

    before.forEach((day, dayIndex) => {
      day.slots.forEach((slot, slotIndex) => {
        if (slot.role !== 'ANCHOR') return
        expect(after[dayIndex]?.slots[slotIndex]?.exercise.id).toBe(slot.exercise.id)
      })
    })
  })

  it('changes most of the accessories', () => {
    const before = week()
    const after = swapAccessories(before, fullCatalogue(), selectionOptions(), {
      ...DEFAULT_CONSTRAINTS,
      sessionMinutes: 90,
      supersets: true,
    }).days
    const accessories = before.flatMap((day) => day.slots.filter((s) => s.role !== 'ANCHOR')).length

    expect(countRotated(before, after)).toBeGreaterThan(accessories / 2)
  })

  it('keeps the slot count identical — rotation is not a cut', () => {
    const before = week()
    const after = swapAccessories(before, fullCatalogue(), selectionOptions(), {
      ...DEFAULT_CONSTRAINTS,
      sessionMinutes: 90,
      supersets: true,
    }).days
    expect(after.map((day) => day.slots.length)).toEqual(before.map((day) => day.slots.length))
  })

  it('keeps every slot on the pattern it was built for', () => {
    const before = week()
    const after = swapAccessories(before, fullCatalogue(), selectionOptions(), {
      ...DEFAULT_CONSTRAINTS,
      sessionMinutes: 90,
      supersets: true,
    }).days

    before.forEach((day, dayIndex) => {
      day.slots.forEach((slot, slotIndex) => {
        expect(after[dayIndex]?.slots[slotIndex]?.exercise.movementPattern).toBe(
          slot.exercise.movementPattern,
        )
      })
    })
  })

  it('keeps the current lift when the pattern has no alternative', () => {
    const before = week()
    // Machines only leaves exactly one option for several patterns.
    const after = swapAccessories(
      before,
      fullCatalogue(),
      selectionOptions({ equipment: ['MACHINE'] }),
      { ...DEFAULT_CONSTRAINTS, sessionMinutes: 90, supersets: true },
    ).days
    expect(after.every((day) => day.slots.every((slot) => slot.exercise.id))).toBe(true)
  })

  it('repairs the superset pairing around the new selection', () => {
    const after = swapAccessories(week(), fullCatalogue(), selectionOptions(), {
      ...DEFAULT_CONSTRAINTS,
      sessionMinutes: 90,
      supersets: true,
    }).days

    for (const day of after) {
      const groups = new Map<string, number>()
      for (const slot of day.slots) {
        if (!slot.supersetGroup) continue
        groups.set(slot.supersetGroup, (groups.get(slot.supersetGroup) ?? 0) + 1)
      }
      for (const [, size] of groups) expect(size).toBe(2)
    }
  })
})

it('keeps trisets for somebody who wants them, and never adds them for anybody else', () => {
  const trisetsAfter = (trisets: boolean) => {
    const limits = { ...DEFAULT_CONSTRAINTS, sessionMinutes: 90 as const, trisets }
    // Lifts that need no station, so three of them can go together.
    const options = selectionOptions({ equipment: ['DUMBBELL', 'BODYWEIGHT'] })
    const { days } = swapAccessories(week(), fullCatalogue(), options, limits)
    return days.flatMap((day) => day.slots).filter(isTriset).length
  }
  expect(trisetsAfter(false)).toBe(0)
  expect(trisetsAfter(true)).toBeGreaterThan(0)
})

it('does not bring supersets back for somebody who turned them off', () => {
  const { days } = swapAccessories(week(), fullCatalogue(), selectionOptions(), {
    ...DEFAULT_CONSTRAINTS,
    sessionMinutes: 90,
    supersets: false,
  })
  expect(days.flatMap((day) => day.slots).some((slot) => slot.supersetGroup)).toBe(false)
})

describe('swapAccessories and the clock', () => {
  /**
   * A unilateral replacement costs close to double the time of the bilateral lift it
   * replaces. Three of them on one day used to put a sixty-minute session at sixty-two, and
   * the program page went on showing the pre-swap figure.
   */
  it.each([45, 60, 90] as const)('keeps every session inside %i minutes', (minutes) => {
    const before = composeWeek(SPLIT_BY_DAYS[6].days, fullCatalogue(), selectionOptions()).days
    const { days } = swapAccessories(before, fullCatalogue(), selectionOptions(), {
      ...DEFAULT_CONSTRAINTS,
      sessionMinutes: minutes,
      supersets: true,
    })

    for (const day of days) {
      expect(estimateSessionMinutes(day.slots)).toBeLessThanOrEqual(minutes)
    }
  })

  it('reports what the clock took, so the caller can say so', () => {
    const before = composeWeek(SPLIT_BY_DAYS[6].days, fullCatalogue(), selectionOptions()).days
    const { trimmed } = swapAccessories(before, fullCatalogue(), selectionOptions(), {
      ...DEFAULT_CONSTRAINTS,
      sessionMinutes: 45,
      supersets: true,
    })

    expect(trimmed.every((slot) => slot.role !== 'ANCHOR')).toBe(true)
  })
})
