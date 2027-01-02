import { describe, expect, it } from 'vitest'
import { fullCatalogue } from '@test/fixtures/catalogue'
import { withoutLift } from './avoid'
import type { Constraints } from './constraints'
import { DEFAULT_CONSTRAINTS } from './defaults'
import { dropLoad, hasDropSetsIn, isDroppable } from './drop-sets'
import { generateProgram } from './generate'
import { estimateSessionSeconds } from './time'
import type { Equipment } from '@/lib/validation/domain'

const generate = (overrides: Partial<Constraints> = {}) =>
  generateProgram({
    constraints: { ...DEFAULT_CONSTRAINTS, sessionMinutes: 90, dropSets: true, ...overrides },
    catalogue: fullCatalogue(),
  })
const slotsOf = (overrides?: Partial<Constraints>) =>
  generate(overrides).days.flatMap((day) => day.slots)

describe('planning drop sets', () => {
  it('ends at most two smaller lifts a day with one, on quick equipment', () => {
    for (const { slots } of generate().days) {
      const chosen = slots.filter((slot) => slot.hasDropSet)
      expect(chosen.length).toBeLessThanOrEqual(2)
      for (const { role, exercise } of chosen) {
        expect(role).toBe('ISOLATION')
        expect(isDroppable(exercise.equipment)).toBe(true)
      }
    }
    expect(slotsOf().some((slot) => slot.hasDropSet)).toBe(true)
  })

  it('plans none unless asked, and never for a beginner', () => {
    expect(slotsOf({ dropSets: false }).some((slot) => slot.hasDropSet)).toBe(false)
    expect(slotsOf({ experience: 'BEGINNER' }).some((slot) => slot.hasDropSet)).toBe(false)
  })

  it.each([45, 60, 90] as const)('stays inside %i minutes and takes no lift away', (minutes) => {
    for (const experience of ['INTERMEDIATE', 'ADVANCED'] as const) {
      for (const daysPerWeek of [2, 3, 4, 5, 6] as const) {
        const limits = { sessionMinutes: minutes, experience, daysPerWeek }
        const withDrops = generate(limits).days
        const without = generate({ ...limits, dropSets: false }).days
        for (const { slots } of withDrops) {
          expect(estimateSessionSeconds(slots)).toBeLessThanOrEqual(minutes * 60)
        }
        expect(withDrops.map((day) => day.slots.map((slot) => slot.exercise.id))).toEqual(
          without.map((day) => day.slots.map((slot) => slot.exercise.id)),
        )
      }
    }
  })

  it('leaves them out of the first weeks and the easy week', () => {
    expect([1, 2, 3, 4, 5, 6].filter(hasDropSetsIn)).toEqual([3, 4, 5])
  })

  it('drops the plan for one when a lift is replaced by something slow to change', () => {
    const { days } = generate()
    const slot = days.flatMap((day) => day.slots).find((entry) => entry.hasDropSet)!
    const barbell = { ...slot.exercise, id: 'bar', slug: 'bar', equipment: 'BARBELL' as const }
    const after = withoutLift(
      days,
      slot.exercise.id,
      [barbell],
      new Set(['BARBELL']),
      DEFAULT_CONSTRAINTS,
    )
    const replaced = after.days.flatMap((day) => day.slots).filter((s) => s.exercise.id === 'bar')
    expect(replaced.length).toBeGreaterThan(0)
    expect(replaced.every((entry) => !entry.hasDropSet)).toBe(true)
  })
})

describe('the weight of a drop', () => {
  const of = (weight: number, equipment: Equipment = 'DUMBBELL') =>
    dropLoad(weight, { equipment, unit: 'KG', gym: null })

  it('takes off about a quarter', () => {
    expect(of(20)).toBe(15)
    expect(of(40)).toBe(30)
  })

  it('is always lighter, and there is none below the lightest', () => {
    for (let weight = 2.5; weight <= 50; weight += 2.5) {
      const drop = of(weight)
      if (drop !== null) expect(drop).toBeLessThan(weight)
    }
    expect(of(0)).toBeNull()
  })
})
