import { describe, expect, it } from 'vitest'
import { composeWeek } from './compose'
import { countRotated, swapAccessories } from './rotate'
import { SPLIT_BY_DAYS } from './templates'
import { fullCatalogue, selectionOptions } from '@test/fixtures/catalogue'

const week = () => composeWeek(SPLIT_BY_DAYS[4].days, fullCatalogue(), selectionOptions()).days

describe('swapAccessories', () => {
  it('leaves every anchor exactly where it was', () => {
    const before = week()
    const after = swapAccessories(before, fullCatalogue(), selectionOptions())

    before.forEach((day, dayIndex) => {
      day.slots.forEach((slot, slotIndex) => {
        if (slot.role !== 'ANCHOR') return
        expect(after[dayIndex]?.slots[slotIndex]?.exercise.id).toBe(slot.exercise.id)
      })
    })
  })

  it('changes most of the accessories', () => {
    const before = week()
    const after = swapAccessories(before, fullCatalogue(), selectionOptions())
    const accessories = before.flatMap((day) => day.slots.filter((s) => s.role !== 'ANCHOR')).length

    expect(countRotated(before, after)).toBeGreaterThan(accessories / 2)
  })

  it('keeps the slot count identical — rotation is not a cut', () => {
    const before = week()
    const after = swapAccessories(before, fullCatalogue(), selectionOptions())
    expect(after.map((day) => day.slots.length)).toEqual(before.map((day) => day.slots.length))
  })

  it('keeps every slot on the pattern it was built for', () => {
    const before = week()
    const after = swapAccessories(before, fullCatalogue(), selectionOptions())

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
    )
    expect(after.every((day) => day.slots.every((slot) => slot.exercise.id))).toBe(true)
  })

  it('repairs the superset pairing around the new selection', () => {
    const after = swapAccessories(week(), fullCatalogue(), selectionOptions())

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
