import { describe, expect, it } from 'vitest'
import { BUDGETED_MUSCLES, experienceSchema, type BudgetedMuscle } from '@/lib/validation/domain'
import { MAX_SETS_PER_SLOT, MIN_SETS_PER_SLOT, previousBlockOf } from './compose'
import { SHORTFALL_TOLERANCE_SETS } from './ledger'
import { REQUIRED_WEEKLY_PATTERNS } from './patterns'
import { constraintsSchema, type Constraints } from './constraints'
import { BLOCK_WEEKS, generateProgram } from './generate'
import { canPair } from './supersets'
import { estimateSessionMinutes, estimateSessionSeconds } from './time'
import { catalogueWithout, fullCatalogue } from '@test/fixtures/catalogue'

const BASE: Constraints = {
  plan: 'BALANCED',
  daysPerWeek: 4,
  sessionMinutes: 60,
  availableEquipment: ['BARBELL', 'DUMBBELL', 'MACHINE', 'CABLE', 'BODYWEIGHT'],
  priorityMuscles: [],
  experience: 'INTERMEDIATE',
  supersets: true,
  trisets: false,
  dropSets: false,
  excludedExerciseIds: [],
}

const generate = (overrides: Partial<Constraints> = {}, catalogue = fullCatalogue()) =>
  generateProgram({ constraints: { ...BASE, ...overrides }, catalogue })

const DAY_COUNTS = [2, 3, 4, 5, 6] as const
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

  it.each(LENGTHS)('can do without supersets, and still fits %i minutes', (sessionMinutes) => {
    for (const daysPerWeek of DAY_COUNTS) {
      for (const experience of experienceSchema.options) {
        const { days } = generate({ daysPerWeek, sessionMinutes, experience, supersets: false })
        for (const day of days) {
          expect(day.slots.every((slot) => slot.supersetGroup === null)).toBe(true)
          expect(estimateSessionMinutes(day.slots)).toBeLessThanOrEqual(sessionMinutes)
        }
      }
    }
  })

  it('reads a plan from before supersets were a choice as having them', () => {
    const older = { ...BASE, supersets: undefined }
    expect(constraintsSchema.parse(older).supersets).toBe(true)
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

  it('says what each one really got, and that it was not free', () => {
    const before = totals(generate())
    const after = totals(program)
    const text = program.notes.find((entry) => entry.kind === 'PRIORITY_TRADE')?.text

    expect(after.SIDE_DELT).toBeGreaterThan(before.SIDE_DELT!)
    expect(after.HAMSTRINGS).toBeGreaterThan(before.HAMSTRINGS!)
    expect(text).toContain(`Side delt: ${before.SIDE_DELT} to ${after.SIDE_DELT} weekly sets.`)
    expect(text).toMatch(/cannot raise one muscle for free/)
  })
})

it('does not claim a priority gained sets when it did not', () => {
  const text = (overrides: Partial<Constraints>) =>
    generate(overrides).notes.find((entry) => entry.kind === 'PRIORITY_TRADE')?.text

  expect(text({ daysPerWeek: 6, priorityMuscles: ['BICEPS'] })).toBe(
    'Biceps: still 19 weekly sets, which is already priority volume.',
  )
  expect(text({ daysPerWeek: 3, priorityMuscles: ['BICEPS'] })).toBe(
    'Biceps: still 5 weekly sets, because no smaller lift for it has room for more.',
  )
})

const WEEKS = DAY_COUNTS.flatMap((daysPerWeek) =>
  LENGTHS.map((sessionMinutes) => ({ daysPerWeek, sessionMinutes })),
)

function totals(program: ReturnType<typeof generate>): Partial<Record<BudgetedMuscle, number>> {
  return Object.fromEntries(program.ledger.rows.map((row) => [row.muscle, row.total]))
}

describe.each(experienceSchema.options)('priority muscles for a %s', (experience) => {
  const each = WEEKS.flatMap((week) => BUDGETED_MUSCLES.map((muscle) => ({ ...week, muscle })))

  it.each(each)(
    '$muscle, $daysPerWeek x $sessionMinutes: never loses sets, limits hold and nobody is cut below target',
    ({ muscle, ...week }) => {
      const plain = generate({ ...week, experience })
      const focused = generate({ ...week, experience, priorityMuscles: [muscle] })
      const before = totals(plain)
      const after = totals(focused)

      if (experience !== 'ADVANCED') {
        expect(after[muscle]).toBeGreaterThanOrEqual(before[muscle]!)
      }

      focused.days.forEach((day, dayIndex) => {
        expect(estimateSessionSeconds(day.slots)).toBeLessThanOrEqual(week.sessionMinutes * 60)
        day.slots.forEach((slot, slotIndex) => {
          const same = plain.days[dayIndex]!.slots[slotIndex]!
          expect(slot.exercise.slug).toBe(same.exercise.slug)
          expect(slot.targetSets).toBeGreaterThanOrEqual(MIN_SETS_PER_SLOT)
          expect(slot.targetSets).toBeLessThanOrEqual(MAX_SETS_PER_SLOT)
          if (slot.role === 'ANCHOR') expect(slot.targetSets).toBe(same.targetSets)
        })
      })

      if (experience === 'ADVANCED') return
      for (const other of focused.ledger.rows.filter((row) => row.muscle !== muscle)) {
        const lost = before[other.muscle]! - other.total
        // Half a set can go when the lift that paid also assisted this muscle.
        if (lost > 0) {
          expect(other.total).toBeGreaterThanOrEqual(
            Math.min(other.target, before[other.muscle]!) - SHORTFALL_TOLERANCE_SETS,
          )
        }
      }
    },
  )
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

describe('the block after this one', () => {
  type Generated = ReturnType<typeof generate>

  const after = (before: Generated, overrides: Partial<Constraints> = {}) =>
    generateProgram({
      constraints: { ...BASE, ...overrides },
      catalogue: fullCatalogue(),
      previous: previousBlockOf(before.days),
    })

  const slotsOf = (program: Generated) => program.days.flatMap((day) => day.slots)
  const anchorsOf = (program: Generated) =>
    slotsOf(program)
      .filter((slot) => slot.role === 'ANCHOR')
      .map((slot) => slot.exercise.slug)
  const accessoriesOf = (program: Generated) =>
    slotsOf(program).filter((slot) => slot.role !== 'ANCHOR')
  /** What selection covered. The clock cuts afterwards and may take one, as in any block. */
  const stretchedMuscles = (program: Generated) => {
    const chosen = new Set([
      ...slotsOf(program).map((slot) => slot.exercise.name),
      ...program.trimmed.map((slot) => slot.exerciseName),
    ])
    return new Set(
      fullCatalogue()
        .filter((exercise) => exercise.isStretchBiased && chosen.has(exercise.name))
        .map((exercise) => exercise.primaryMuscle),
    )
  }
  const repeatsIn = (program: Generated) => {
    const ids = slotsOf(program).map((slot) => slot.exercise.id)
    return ids.length - new Set(ids).size
  }

  const SHAPES = DAY_COUNTS.flatMap((daysPerWeek) =>
    LENGTHS.map((sessionMinutes) => ({ daysPerWeek, sessionMinutes })),
  )

  // Five days anchors two sessions on the same pattern, so this also covers telling them apart.
  it.each(SHAPES)('keeps every anchor, block after block: %o', (shape) => {
    const first = generate(shape)
    const second = after(first, shape)
    expect(anchorsOf(second)).toEqual(anchorsOf(first))
    expect(anchorsOf(after(second, shape))).toEqual(anchorsOf(first))
  })

  it.each(SHAPES)('repeats an accessory only when nothing fresh would do: %o', (shape) => {
    const first = generate(shape)
    const second = after(first, shape)
    const before = new Set(slotsOf(first).map((slot) => slot.exercise.id))
    const inWeek = new Set(slotsOf(second).map((slot) => slot.exercise.id))

    expect(accessoriesOf(second).some((slot) => !before.has(slot.exercise.id))).toBe(true)

    // The clock may have cut a slot that held the fresh lift, so cut lifts count as taken.
    const cut = new Set(second.trimmed.map((slot) => slot.exerciseName))
    for (const { exercise } of accessoriesOf(second)) {
      if (!before.has(exercise.id) || exercise.isStretchBiased) continue
      const fresh = fullCatalogue().filter(
        (candidate) =>
          candidate.movementPattern === exercise.movementPattern &&
          !before.has(candidate.id) &&
          !inWeek.has(candidate.id) &&
          !cut.has(candidate.name),
      )
      expect(fresh.map((candidate) => candidate.slug)).toEqual([])
    }
  })

  it.each(SHAPES)('chooses a lift for every stretched muscle, inside the clock: %o', (shape) => {
    const first = generate(shape)
    const second = after(first, shape)

    expect([...stretchedMuscles(second)]).toEqual(
      expect.arrayContaining([...stretchedMuscles(first)]),
    )
    expect(repeatsIn(second)).toBeLessThanOrEqual(repeatsIn(first))
    for (const day of second.days) {
      expect(estimateSessionMinutes(day.slots)).toBeLessThanOrEqual(shape.sessionMinutes)
    }
  })

  it('is deterministic', () => {
    const first = generate()
    expect(after(first)).toEqual(after(first))
  })

  it('keeps the gentler lift that joint pain moved the block to', () => {
    const first = generate()
    const gentler = fullCatalogue().find((exercise) => exercise.slug === 'machine-chest-press')!
    const press = slotsOf(first).find(
      (slot) => slot.role === 'ANCHOR' && slot.exercise.movementPattern === 'HORIZONTAL_PRESS',
    )!
    expect(press.exercise.slug).not.toBe(gentler.slug)
    press.exercise = gentler

    expect(anchorsOf(after(first))).toContain('machine-chest-press')
  })

  it('leaves a lift that hurt out of the accessories, unless the pattern has nothing else', () => {
    const first = generate()
    const next = (painfulIds: string[], catalogue = fullCatalogue()) =>
      slotsOf(
        generateProgram({
          constraints: BASE,
          catalogue,
          previous: { ...previousBlockOf(first.days), painfulIds },
        }),
      ).map((slot) => slot.exercise.slug)

    // The only stretch-biased pull-up, so it also proves that pain outranks the guarantee.
    expect(next([])).toContain('weighted-pull-up')
    expect(next(['weighted-pull-up'])).not.toContain('weighted-pull-up')

    const onlyPullUps = fullCatalogue().filter(
      ({ movementPattern, slug }) =>
        movementPattern !== 'VERTICAL_PULL' || slug === 'weighted-pull-up',
    )
    expect(next(['weighted-pull-up'], onlyPullUps)).toContain('weighted-pull-up')
  })

  it('replaces an anchor the user can no longer do', () => {
    const first = generate()
    expect(anchorsOf(first)).toContain('barbell-row')

    const noBarbell = after(first, { availableEquipment: ['DUMBBELL', 'MACHINE', 'CABLE'] })
    expect(slotsOf(noBarbell).every((slot) => slot.exercise.equipment !== 'BARBELL')).toBe(true)
    expect(anchorsOf(noBarbell)).toHaveLength(anchorsOf(first).length)

    const excluded = after(first, { excludedExerciseIds: ['barbell-row'] })
    expect(slotsOf(excluded).map((slot) => slot.exercise.slug)).not.toContain('barbell-row')
  })

  it('carries what fits when the number of days changes', () => {
    const first = generate({ daysPerWeek: 4 })
    const second = after(first, { daysPerWeek: 6 })
    // Six days anchors on the same six patterns as four, in a different order.
    expect([...anchorsOf(second)].sort()).toEqual([...anchorsOf(first)].sort())
  })
  describe('when the last block led the hinge day with a back extension', () => {
    const lift = (slug: string) => fullCatalogue().find((exercise) => exercise.slug === slug)!
    const hingeOf = (program: Generated) =>
      slotsOf(program).find(
        (slot) => slot.role === 'ANCHOR' && slot.exercise.movementPattern === 'HINGE',
      )!
    /** A block as the engine built it before it checked an anchor's reps. */
    const oldBlock = () => {
      const program = generate()
      hingeOf(program).exercise = lift('back-extension')
      return program
    }

    it('replaces it and keeps every other anchor', () => {
      const old = oldBlock()
      expect(anchorsOf(after(old))).toEqual(
        anchorsOf(old).map((slug) => (slug === 'back-extension' ? 'romanian-deadlift' : slug)),
      )
    })

    it('keeps it, at its own reps, when every hinge that fits hurt', () => {
      const painfulIds = fullCatalogue()
        .filter(({ movementPattern }) => movementPattern === 'HINGE')
        .map(({ id }) => id)
        .filter((id) => id !== 'back-extension')
      const next = generateProgram({
        constraints: BASE,
        catalogue: fullCatalogue(),
        previous: { ...previousBlockOf(oldBlock().days), painfulIds },
      })
      expect(hingeOf(next)).toMatchObject({
        exercise: { slug: 'back-extension' },
        repRangeLow: 10,
        repRangeHigh: 15,
      })
    })
  })
})

describe('the lifts that anchor a block', () => {
  const EQUIPMENT: Constraints['availableEquipment'][] = [
    BASE.availableEquipment,
    ['BARBELL', 'BODYWEIGHT'],
    ['DUMBBELL', 'BODYWEIGHT'],
    ['MACHINE', 'CABLE'],
    ['BODYWEIGHT'],
  ]
  const CASES = EQUIPMENT.flatMap((availableEquipment) =>
    DAY_COUNTS.flatMap((daysPerWeek) =>
      LENGTHS.map((sessionMinutes) => ({ availableEquipment, daysPerWeek, sessionMinutes })),
    ),
  )
  const anchorsIn = (constraints: Partial<Constraints>) =>
    generate(constraints).days.flatMap((day) => day.slots.filter((slot) => slot.role === 'ANCHOR'))

  it.each(CASES)('are prescribed reps they are trained in: %o', (constraints) => {
    for (const { exercise, repRangeLow, repRangeHigh } of anchorsIn(constraints)) {
      expect(exercise.defaultRepLow).toBeLessThanOrEqual(repRangeHigh)
      expect(exercise.defaultRepHigh).toBeGreaterThanOrEqual(repRangeLow)
    }
  })

  const hinge = (constraints: Partial<Constraints>) => {
    const slot = anchorsIn(constraints).find((s) => s.exercise.movementPattern === 'HINGE')!
    return [slot.exercise.slug, slot.repRangeLow, slot.repRangeHigh]
  }

  it('lead the hinge day with a Romanian deadlift, the cheaper one in a short session', () => {
    expect(hinge({})).toEqual(['romanian-deadlift', 5, 8])
    expect(hinge({ sessionMinutes: 45 })).toEqual(['dumbbell-romanian-deadlift', 5, 8])
  })

  it('leave the back extension at its own reps when bodyweight is all there is', () => {
    expect(hinge({ availableEquipment: ['BODYWEIGHT'] })).toEqual(['back-extension', 10, 15])
  })
})

describe('two days a week', () => {
  it('trains every muscle inside an hour', () => {
    const { rows } = generate({ daysPerWeek: 2 }).ledger
    expect(rows.filter((row) => row.total === 0)).toEqual([])
  })

  it('says a third day would help', () => {
    const { shortfalls } = generate({ daysPerWeek: 2, sessionMinutes: 90 }).ledger
    const dayBound = shortfalls.filter((entry) => entry.reason === 'DAYS')
    expect(dayBound[0]?.options).toContain('Train 3 days a week.')
  })
})
