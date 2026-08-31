import { describe, expect, it } from 'vitest'
import { REQUIRED_WEEKLY_PATTERNS } from './patterns'
import type { Constraints } from './constraints'
import { BLOCK_WEEKS, generateProgram } from './generate'
import { canPair } from './supersets'
import { estimateSessionMinutes } from './time'
import { catalogueWithout, fullCatalogue } from '@test/fixtures/catalogue'

const BASE: Constraints = {
  daysPerWeek: 4,
  sessionMinutes: 60,
  availableEquipment: ['BARBELL', 'DUMBBELL', 'MACHINE', 'CABLE', 'BODYWEIGHT'],
  priorityMuscles: [],
  experience: 'INTERMEDIATE',
  excludedExerciseIds: [],
}

const generate = (overrides: Partial<Constraints> = {}, catalogue = fullCatalogue()) =>
  generateProgram({ constraints: { ...BASE, ...overrides }, catalogue })

const DAY_COUNTS = [3, 4, 5, 6] as const
const LENGTHS = [45, 60, 90] as const

describe('generateProgram', () => {
  it('is deterministic — the same constraints always give the same program', () => {
    const first = generate()
    const second = generate()

    const shape = (program: ReturnType<typeof generate>) =>
      program.days.map((day) => day.slots.map((slot) => `${slot.exercise.slug}:${slot.targetSets}`))

    expect(shape(first)).toEqual(shape(second))
  })

  it('builds a six-week block', () => {
    expect(generate().weeks).toBe(BLOCK_WEEKS)
  })

  it.each(DAY_COUNTS)('produces %i days, each with something in it', (daysPerWeek) => {
    const program = generate({ daysPerWeek })
    expect(program.days).toHaveLength(daysPerWeek)
    expect(program.days.every((day) => day.slots.length > 0)).toBe(true)
  })

  it.each(LENGTHS)('keeps every session inside %i minutes', (sessionMinutes) => {
    for (const daysPerWeek of DAY_COUNTS) {
      const program = generate({ daysPerWeek, sessionMinutes })
      for (const day of program.days) {
        expect(estimateSessionMinutes(day.slots)).toBeLessThanOrEqual(sessionMinutes)
      }
    }
  })

  it('never puts an isolation lift in front of a compound', () => {
    const weight = { ANCHOR: 0, SECONDARY: 1, ISOLATION: 2 } as const
    for (const daysPerWeek of DAY_COUNTS) {
      for (const day of generate({ daysPerWeek }).days) {
        const order = day.slots.map((slot) => weight[slot.role])
        expect(order).toEqual([...order].sort((a, b) => a - b))
      }
    }
  })

  it.each(REQUIRED_WEEKLY_PATTERNS)('covers %s in a well-equipped four-day week', (pattern) => {
    const patterns = generate({ sessionMinutes: 90 }).days.flatMap((day) =>
      day.slots.map((slot) => slot.exercise.movementPattern),
    )
    expect(patterns).toContain(pattern)
  })

  it('never selects an excluded exercise', () => {
    const excluded = generate().days[0]?.slots[0]?.exercise.id
    expect(excluded).toBeDefined()

    const program = generate({ excludedExerciseIds: [excluded!] })
    const used = program.days.flatMap((day) => day.slots.map((slot) => slot.exercise.id))
    expect(used).not.toContain(excluded)
  })
})

describe('superset pairing', () => {
  it('only pairs slots that could legitimately be paired', () => {
    for (const daysPerWeek of DAY_COUNTS) {
      for (const day of generate({ daysPerWeek, sessionMinutes: 90 }).days) {
        const groups = new Map<string, typeof day.slots>()
        for (const slot of day.slots) {
          if (!slot.supersetGroup) continue
          groups.set(slot.supersetGroup, [...(groups.get(slot.supersetGroup) ?? []), slot])
        }

        for (const [, pair] of groups) {
          expect(pair).toHaveLength(2)
          const [first, second] = pair
          expect(first!.role).not.toBe('ANCHOR')
          expect(second!.role).not.toBe('ANCHOR')
          expect(
            canPair({ ...first!, supersetGroup: null }, { ...second!, supersetGroup: null }),
          ).toBe(true)
        }
      }
    }
  })

  it('pairs consecutive slots, never slots with something in between', () => {
    for (const day of generate({ sessionMinutes: 90 }).days) {
      day.slots.forEach((slot, index) => {
        if (!slot.supersetGroup) return
        const neighbours = [day.slots[index - 1], day.slots[index + 1]]
        expect(neighbours.some((other) => other?.supersetGroup === slot.supersetGroup)).toBe(true)
      })
    }
  })
})

describe('two priority muscles', () => {
  const program = generate({ priorityMuscles: ['SIDE_DELT', 'HAMSTRINGS'] })

  it('raises both and lowers the rest', () => {
    expect(program.targets.get('SIDE_DELT')?.adjustment).toBe('RAISED')
    expect(program.targets.get('HAMSTRINGS')?.adjustment).toBe('RAISED')
    expect(program.targets.get('CHEST')?.adjustment).toBe('LOWERED')
  })

  it('says out loud that the trade is not free', () => {
    const note = program.notes.find((entry) => entry.kind === 'PRIORITY_TRADE')
    expect(note?.text).toContain('side delt and hamstrings')
    expect(note?.text).toMatch(/cannot raise one muscle for free/)
  })
})

describe('no barbell', () => {
  const program = generate({
    availableEquipment: ['DUMBBELL', 'MACHINE', 'CABLE', 'BODYWEIGHT'],
  })

  it('still fills every slot', () => {
    expect(program.uncovered).toEqual([])
  })

  it('selects nothing that needs a barbell', () => {
    const equipment = program.days.flatMap((day) =>
      day.slots.map((slot) => slot.exercise.equipment),
    )
    expect(equipment).not.toContain('BARBELL')
  })

  it.each(REQUIRED_WEEKLY_PATTERNS)('still covers %s', (pattern) => {
    const patterns = generateProgram({
      constraints: {
        ...BASE,
        sessionMinutes: 90,
        availableEquipment: ['DUMBBELL', 'MACHINE', 'CABLE', 'BODYWEIGHT'],
      },
      catalogue: fullCatalogue(),
    }).days.flatMap((day) => day.slots.map((slot) => slot.exercise.movementPattern))

    expect(patterns).toContain(pattern)
  })
})

describe('a pattern with nothing to fill it', () => {
  const program = generate({ daysPerWeek: 3, availableEquipment: ['BODYWEIGHT'] })

  it('leaves the slot empty rather than substituting something that does not belong', () => {
    expect(program.uncovered.length).toBeGreaterThan(0)
    const slugs = program.days.flatMap((day) => day.slots.map((slot) => slot.exercise.equipment))
    expect(new Set(slugs)).toEqual(new Set(['BODYWEIGHT']))
  })

  it('blames the equipment, not the calendar', () => {
    const sideDelt = program.ledger.shortfalls.find((entry) => entry.muscle === 'SIDE_DELT')
    expect(sideDelt?.reason).toBe('EQUIPMENT')
    expect(sideDelt?.explanation).toContain('lateral raise')
  })

  it('names equipment that would actually unlock it', () => {
    const sideDelt = program.ledger.shortfalls.find((entry) => entry.muscle === 'SIDE_DELT')
    expect(sideDelt?.options[0]).toMatch(/dumbbell|cable|machine/)
  })

  it('tells the user the slots are empty rather than pretending otherwise', () => {
    const note = program.notes.find((entry) => entry.kind === 'UNCOVERED')
    expect(note?.text).toMatch(/Those slots are empty/)
  })
})

describe('a muscle that cannot reach its target', () => {
  it('blames the clock when the slot existed and was cut', () => {
    const program = generate({ sessionMinutes: 45 })
    const timeBound = program.ledger.shortfalls.filter((entry) => entry.reason === 'TIME')

    expect(timeBound.length).toBeGreaterThan(0)
    expect(timeBound[0]?.options[0]).toMatch(/minutes/)
  })

  it('blames the week when there was never a slot to cut', () => {
    const program = generate({ daysPerWeek: 3, sessionMinutes: 90 })
    const dayBound = program.ledger.shortfalls.filter((entry) => entry.reason === 'DAYS')

    expect(dayBound.length).toBeGreaterThan(0)
    expect(dayBound[0]?.options).toContain('Train 4 days a week.')
  })

  it('stops offering more days to someone already training six', () => {
    const program = generate({ daysPerWeek: 6 })
    for (const shortfall of program.ledger.shortfalls) {
      expect(shortfall.options.join(' ')).not.toMatch(/Train 7 days/)
    }
  })

  it('says every muscle is covered when it is', () => {
    const program = generateProgram({
      constraints: { ...BASE, daysPerWeek: 6, sessionMinutes: 90 },
      catalogue: fullCatalogue(),
    })

    if (program.ledger.shortfalls.length === 0) {
      expect(program.notes.some((note) => note.kind === 'ALL_CLEAR')).toBe(true)
    } else {
      expect(program.notes.some((note) => note.kind === 'SHORTFALL')).toBe(true)
    }
  })
})

describe('a gym with only machines', () => {
  it('builds a complete week from machines alone where the library allows', () => {
    const program = generateProgram({
      constraints: { ...BASE, availableEquipment: ['MACHINE'], sessionMinutes: 90 },
      catalogue: catalogueWithout([]),
    })

    expect(program.days.every((day) => day.slots.length > 0)).toBe(true)
    const equipment = new Set(
      program.days.flatMap((day) => day.slots.map((slot) => slot.exercise.equipment)),
    )
    expect(equipment).toEqual(new Set(['MACHINE']))
  })
})
