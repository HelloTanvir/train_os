import { describe, expect, it } from 'vitest'
import { BUDGETED_MUSCLES, experienceSchema } from '@/lib/validation/domain'
import { fullCatalogue } from '@test/fixtures/catalogue'
import { DEFAULT_MUSCLE_BUDGETS, weeklyTargets } from './budget'
import {
  directSets,
  MAX_DIRECT_SETS_PER_MUSCLE_PER_SESSION,
  MAX_SETS_PER_SLOT,
  type ComposedDay,
} from './compose'
import type { Constraints } from './constraints'
import { DEFAULT_CONSTRAINTS } from './defaults'
import { generateProgram } from './generate'
import { blockWeeks, weekPrescription } from './progression'
import { estimateSessionSeconds } from './time'

const generate = (overrides: Partial<Constraints>) =>
  generateProgram({
    constraints: { ...DEFAULT_CONSTRAINTS, ...overrides },
    catalogue: fullCatalogue(),
  })

const WEEKS = ([3, 4, 5, 6] as const).flatMap((daysPerWeek) =>
  ([45, 60, 90] as const).map((sessionMinutes) => ({ daysPerWeek, sessionMinutes })),
)

const setCount = (days: readonly ComposedDay[]) =>
  days.flatMap((day) => day.slots).reduce((total, slot) => total + slot.targetSets, 0)

const lifts = (days: readonly ComposedDay[]) =>
  days.map((day) => day.slots.map((slot) => slot.exercise.slug))

const experienceNote = (program: ReturnType<typeof generate>) =>
  program.notes.find((note) => note.kind === 'EXPERIENCE')?.text

describe.each(experienceSchema.options)('a block for a %s', (experience) => {
  it.each(WEEKS)('fits $sessionMinutes minutes on $daysPerWeek days', (week) => {
    for (const day of generate({ ...week, experience }).days) {
      expect(estimateSessionSeconds(day.slots)).toBeLessThanOrEqual(week.sessionMinutes * 60)
    }
  })
})

describe('a beginner', () => {
  it('gets three sets on main and secondary lifts', () => {
    const slots = generate({ experience: 'BEGINNER' }).days.flatMap((day) => day.slots)
    expect(slots.filter((s) => s.role !== 'ISOLATION').every((s) => s.targetSets === 3)).toBe(true)
  })

  it.each(WEEKS)(
    'loses no lifts the standard plan keeps, $daysPerWeek x $sessionMinutes',
    (week) => {
      const beginner = generate({ ...week, experience: 'BEGINNER' })
      expect(beginner.trimmed.length).toBeLessThanOrEqual(generate(week).trimmed.length)
    },
  )

  it('is not told muscles are short for doing less on purpose', () => {
    expect(generate({ experience: 'BEGINNER' }).ledger.shortfalls).toEqual([])
  })

  it('has lower targets, never under the floor', () => {
    const targets = weeklyTargets(DEFAULT_MUSCLE_BUDGETS, [], 'BEGINNER')
    expect(targets.get('CHEST')?.weeklySets).toBe(9)
    for (const muscle of BUDGETED_MUSCLES) {
      expect(targets.get(muscle)?.weeklySets).toBeGreaterThanOrEqual(
        DEFAULT_MUSCLE_BUDGETS[muscle].floor,
      )
    }
  })

  it('is never asked to go closer than two reps from failure', () => {
    expect(blockWeeks('BEGINNER').map((week) => week.label)).toEqual([
      '3 RIR',
      '2 RIR',
      '2 RIR',
      '2 RIR',
      '2 RIR',
      'Deload',
    ])
    expect(weekPrescription(5, 'BEGINNER')).toMatchObject({ rirLow: 2, rirHigh: 2 })
  })

  it('is told why there is less', () => {
    expect(experienceNote(generate({ experience: 'BEGINNER' }))).toContain('new to lifting')
  })
})

describe('an experienced lifter', () => {
  it.each(WEEKS)('keeps every lift and only gains sets, $daysPerWeek x $sessionMinutes', (week) => {
    const standard = generate(week)
    const advanced = generate({ ...week, experience: 'ADVANCED' })

    expect(lifts(advanced.days)).toEqual(lifts(standard.days))
    advanced.days.forEach((day, dayIndex) =>
      day.slots.forEach((slot, slotIndex) => {
        const before = standard.days[dayIndex]!.slots[slotIndex]!
        if (slot.role === 'ANCHOR') expect(slot.targetSets).toBe(before.targetSets)
        expect(slot.targetSets).toBeGreaterThanOrEqual(before.targetSets)
        expect(slot.targetSets).toBeLessThanOrEqual(MAX_SETS_PER_SLOT)
      }),
    )
  })

  it.each(WEEKS)(
    'stays inside the daily and weekly limits, $daysPerWeek x $sessionMinutes',
    (week) => {
      const standard = generate(week)
      const advanced = generate({ ...week, experience: 'ADVANCED' })

      for (const muscle of BUDGETED_MUSCLES) {
        advanced.days.forEach((day, index) => {
          const before = directSets(standard.days[index]!, muscle)
          expect(directSets(day, muscle)).toBeLessThanOrEqual(
            Math.max(before, MAX_DIRECT_SETS_PER_MUSCLE_PER_SESSION),
          )
        })

        const total = (program: typeof advanced) =>
          program.ledger.rows.find((row) => row.muscle === muscle)!.total
        expect(total(advanced)).toBeLessThanOrEqual(
          Math.max(total(standard), DEFAULT_MUSCLE_BUDGETS[muscle].ceiling),
        )
      }
    },
  )

  it('gets real extra work when there is time for it, and is told how much', () => {
    const standard = generate({ sessionMinutes: 90 })
    const advanced = generate({ sessionMinutes: 90, experience: 'ADVANCED' })
    const extra = setCount(advanced.days) - setCount(standard.days)

    expect(extra).toBeGreaterThanOrEqual(10)
    expect(experienceNote(advanced)).toContain(`${extra} extra smaller-lift sets`)
  })

  it('keeps the usual targets, so extra room is not reported as a shortfall', () => {
    const advanced = generate({ experience: 'ADVANCED' })
    expect(advanced.ledger.shortfalls.length).toBeLessThanOrEqual(
      generate({}).ledger.shortfalls.length,
    )
  })
})

it('says nothing about experience for the standard plan', () => {
  expect(experienceNote(generate({}))).toBeUndefined()
})
