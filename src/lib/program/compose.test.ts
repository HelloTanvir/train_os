import { describe, expect, it } from 'vitest'
import { BUDGETED_MUSCLES } from '@/lib/validation/domain'
import {
  capDirectSetsPerSession,
  composeWeek,
  MAX_DIRECT_SETS_PER_MUSCLE_PER_SESSION,
  MIN_SETS_PER_SLOT,
  trimToTimeBudget,
  type ComposedDay,
} from './compose'
import { fullCatalogue, selectionOptions } from '@test/fixtures/catalogue'
import { DEFAULT_CONSTRAINTS } from './defaults'
import { SPLIT_BY_DAYS } from './templates'
import { estimateSessionMinutes } from './time'

const directSets = (day: ComposedDay, muscle: string) =>
  day.slots
    .filter((slot) => slot.exercise.primaryMuscle === muscle)
    .reduce((total, slot) => total + slot.targetSets, 0)

describe('composeWeek', () => {
  it('fills every slot when the user has everything', () => {
    const { days, uncovered } = composeWeek(
      SPLIT_BY_DAYS[4].days,
      fullCatalogue(),
      selectionOptions(),
    )

    expect(uncovered).toEqual([])
    expect(days).toHaveLength(4)
    expect(days.every((day) => day.slots.length > 0)).toBe(true)
  })

  it('puts compounds before isolation in every session', () => {
    const { days } = composeWeek(SPLIT_BY_DAYS[6].days, fullCatalogue(), selectionOptions())
    const weight = { ANCHOR: 0, SECONDARY: 1, ISOLATION: 2 } as const

    for (const day of days) {
      const order = day.slots.map((slot) => weight[slot.role])
      expect(order).toEqual([...order].sort((a, b) => a - b))
    }
  })

  it.each([2, 3, 4, 5, 6] as const)(
    'at %i days, repeats an exercise only when the pattern has run out of options',
    (dayCount) => {
      const catalogue = fullCatalogue()
      const { days } = composeWeek(SPLIT_BY_DAYS[dayCount].days, catalogue, selectionOptions())
      const slots = days.flatMap((day) => day.slots)

      const byPattern = new Map<string, { used: Set<string>; slots: number }>()
      for (const slot of slots) {
        const pattern = slot.exercise.movementPattern
        const entry = byPattern.get(pattern) ?? { used: new Set<string>(), slots: 0 }
        entry.used.add(slot.exercise.id)
        entry.slots += 1
        byPattern.set(pattern, entry)
      }

      for (const [pattern, entry] of byPattern) {
        const available = catalogue.filter((e) => e.movementPattern === pattern).length
        expect({ pattern, distinct: entry.used.size }).toEqual({
          pattern,
          distinct: Math.min(entry.slots, available),
        })
      }
    },
  )

  it('reports the patterns a bodyweight-only gym cannot cover', () => {
    const { uncovered } = composeWeek(
      SPLIT_BY_DAYS[3].days,
      fullCatalogue(),
      selectionOptions({ equipment: ['BODYWEIGHT'] }),
    )

    expect(uncovered.length).toBeGreaterThan(0)
    expect(uncovered.every((gap) => typeof gap.pattern === 'string')).toBe(true)
  })
})

describe('the per-session per-muscle cap', () => {
  it('binds on a lower day that stacks three quad slots', () => {
    const { days } = composeWeek(SPLIT_BY_DAYS[4].days, fullCatalogue(), selectionOptions())
    const lowerA = days[1]
    expect(lowerA?.key).toBe('lowerA')
    expect(directSets(lowerA!, 'QUADS')).toBeGreaterThan(MAX_DIRECT_SETS_PER_MUSCLE_PER_SESSION)
  })

  it('brings every muscle to or under the cap', () => {
    const { days } = composeWeek(SPLIT_BY_DAYS[4].days, fullCatalogue(), selectionOptions())
    capDirectSetsPerSession(days, BUDGETED_MUSCLES)

    for (const day of days) {
      for (const muscle of BUDGETED_MUSCLES) {
        expect(directSets(day, muscle)).toBeLessThanOrEqual(MAX_DIRECT_SETS_PER_MUSCLE_PER_SESSION)
      }
    }
  })

  it('never reduces an anchor', () => {
    const { days } = composeWeek(SPLIT_BY_DAYS[4].days, fullCatalogue(), selectionOptions())
    capDirectSetsPerSession(days, BUDGETED_MUSCLES)

    const anchors = days.flatMap((day) => day.slots.filter((slot) => slot.role === 'ANCHOR'))
    expect(anchors.every((slot) => slot.targetSets === 4)).toBe(true)
  })

  it('never leaves a slot below the minimum worth doing', () => {
    const { days } = composeWeek(SPLIT_BY_DAYS[4].days, fullCatalogue(), selectionOptions())
    capDirectSetsPerSession(days, BUDGETED_MUSCLES)

    const slots = days.flatMap((day) => day.slots)
    expect(slots.every((slot) => slot.targetSets >= MIN_SETS_PER_SLOT)).toBe(true)
  })

  it('moves the surplus to the muscle’s other exposure rather than deleting it', () => {
    const { days } = composeWeek(SPLIT_BY_DAYS[4].days, fullCatalogue(), selectionOptions())
    const before = days.reduce((total, day) => total + directSets(day, 'QUADS'), 0)

    const moves = capDirectSetsPerSession(days, BUDGETED_MUSCLES)
    const after = days.reduce((total, day) => total + directSets(day, 'QUADS'), 0)
    const dropped = moves
      .filter((move) => move.muscle === 'QUADS' && move.toDayIndex === null)
      .reduce((total, move) => total + move.sets, 0)

    expect(after).toBe(before - dropped)
    expect(moves.some((move) => move.muscle === 'QUADS' && move.toDayIndex !== null)).toBe(true)
  })
})

describe('trimToTimeBudget', () => {
  it.each([45, 60, 90] as const)('brings every session inside %i minutes', (minutes) => {
    const { days } = composeWeek(SPLIT_BY_DAYS[4].days, fullCatalogue(), selectionOptions())
    capDirectSetsPerSession(days, BUDGETED_MUSCLES)
    trimToTimeBudget(days, { ...DEFAULT_CONSTRAINTS, sessionMinutes: minutes })

    for (const day of days) {
      expect(estimateSessionMinutes(day.slots)).toBeLessThanOrEqual(minutes)
    }
  })

  it('never trims an anchor', () => {
    const { days } = composeWeek(SPLIT_BY_DAYS[4].days, fullCatalogue(), selectionOptions())
    const anchorsBefore = days.flatMap((d) => d.slots.filter((s) => s.role === 'ANCHOR')).length

    trimToTimeBudget(days, { ...DEFAULT_CONSTRAINTS, sessionMinutes: 45 })

    const anchorsAfter = days.flatMap((d) => d.slots.filter((s) => s.role === 'ANCHOR')).length
    expect(anchorsAfter).toBe(anchorsBefore)
  })

  it('takes isolation before secondary, within each session', () => {
    const { days } = composeWeek(SPLIT_BY_DAYS[4].days, fullCatalogue(), selectionOptions())
    const removed = trimToTimeBudget(days, { ...DEFAULT_CONSTRAINTS, sessionMinutes: 45 })

    for (const day of days) {
      const roles = removed.filter((slot) => slot.dayIndex === day.dayIndex).map((s) => s.role)
      const firstSecondaryAt = roles.indexOf('SECONDARY')
      const lastIsolationAt = roles.lastIndexOf('ISOLATION')

      if (firstSecondaryAt !== -1 && lastIsolationAt !== -1) {
        expect(firstSecondaryAt).toBeGreaterThan(lastIsolationAt)
      }
    }
  })

  it('leaves a ninety-minute session alone', () => {
    const { days } = composeWeek(SPLIT_BY_DAYS[4].days, fullCatalogue(), selectionOptions())
    capDirectSetsPerSession(days, BUDGETED_MUSCLES)
    expect(trimToTimeBudget(days, { ...DEFAULT_CONSTRAINTS, sessionMinutes: 90 })).toEqual([])
  })
})
