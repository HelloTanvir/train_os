import { afterEach, describe, expect, it } from 'vitest'
import { generateProgram } from '@/lib/program/generate'
import { ROLE_PRESCRIPTION } from '@/lib/program/patterns'
import { DEFAULT_CONSTRAINTS } from '@/lib/program/defaults'
import { db } from './client'
import { getMuscleBudgets, getProgrammableCatalogue } from './programs'

const hasDatabase = Boolean(process.env.DATABASE_URL)
const HAND_ADDED = 'integration-hand-added-press'

async function addByHand(
  overrides: { status?: 'DRAFT' | 'PUBLISHED'; isProgrammable?: boolean } = {},
) {
  return db().exercise.create({
    data: {
      slug: HAND_ADDED,
      name: 'A lift the owner picked up somewhere',
      source: 'MANUAL',
      movementPattern: 'HORIZONTAL_PRESS',
      primaryMuscle: 'CHEST',
      secondaryMuscles: ['TRICEPS'],
      equipment: 'DUMBBELL',
      fatigueCost: 2,
      defaultRepLow: 8,
      defaultRepHigh: 12,
      status: overrides.status ?? 'PUBLISHED',
      isProgrammable: overrides.isProgrammable ?? true,
    },
    select: { id: true },
  })
}

describe.skipIf(!hasDatabase).sequential('what the engine is allowed to see', () => {
  afterEach(async () => {
    await db().exercise.deleteMany({ where: { slug: HAND_ADDED } })
  })

  it('offers only published, programmable exercises that have a movement pattern', async () => {
    const catalogue = await getProgrammableCatalogue()
    const ids = catalogue.map((exercise) => exercise.id)

    const wrong = await db().exercise.count({
      where: {
        id: { in: ids },
        OR: [{ status: 'DRAFT' }, { isProgrammable: false }, { movementPattern: null }],
      },
    })
    expect(wrong).toBe(0)
    expect(catalogue.length).toBeGreaterThan(150)
  })

  it('leaves out everything browsable but unprogrammable', async () => {
    const catalogue = await getProgrammableCatalogue()
    const browsableOnly = await db().exercise.count({
      where: { status: 'PUBLISHED', isProgrammable: false },
    })

    expect(browsableOnly).toBeGreaterThan(400)
    expect(catalogue.length).toBeLessThan(browsableOnly)
  })

  /** §9: a draft must never reach generation, which is what makes the toggle mean something. */
  it('never offers a draft', async () => {
    await addByHand({ status: 'DRAFT' })
    const catalogue = await getProgrammableCatalogue()
    expect(catalogue.some((exercise) => exercise.slug === HAND_ADDED)).toBe(false)
  })

  it('never offers a published exercise the admin has not marked programmable', async () => {
    await addByHand({ isProgrammable: false })
    const catalogue = await getProgrammableCatalogue()
    expect(catalogue.some((exercise) => exercise.slug === HAND_ADDED)).toBe(false)
  })

  /**
   * §12: an admin adds an exercise by hand, publishes it, marks it programmable, and the
   * engine can select it on the next generation. Asserted end to end rather than assumed
   * from the query's WHERE clause.
   */
  it('can select a hand-added exercise on the very next generation', async () => {
    await addByHand()

    const [catalogue, budgets] = await Promise.all([getProgrammableCatalogue(), getMuscleBudgets()])
    expect(catalogue.some((exercise) => exercise.slug === HAND_ADDED)).toBe(true)

    // Exclude every other horizontal press so the assertion is about whether the engine
    // *can* pick it, not about where it happens to sort against nine hundred siblings.
    const rivals = catalogue
      .filter(
        (exercise) =>
          exercise.movementPattern === 'HORIZONTAL_PRESS' && exercise.slug !== HAND_ADDED,
      )
      .map((exercise) => exercise.id)

    const program = generateProgram({
      constraints: {
        ...DEFAULT_CONSTRAINTS,
        sessionMinutes: 90,
        excludedExerciseIds: rivals,
      },
      catalogue,
      budgets,
    })

    const chosen = program.days.flatMap((day) => day.slots.map((slot) => slot.exercise.slug))
    expect(chosen).toContain(HAND_ADDED)
  })

  /** Only the seeded library can show this: the engine's own tests see no imported lifts. */
  it('uses an imported lift only once the curated ones for its pattern are taken', async () => {
    const [catalogue, budgets] = await Promise.all([getProgrammableCatalogue(), getMuscleBudgets()])
    // Ninety minutes, so the clock trims nothing and every lift that was chosen is still there.
    const program = generateProgram({
      constraints: { ...DEFAULT_CONSTRAINTS, sessionMinutes: 90 },
      catalogue,
      budgets,
    })
    expect(program.trimmed).toEqual([])

    const chosen = program.days.flatMap((day) => day.slots.map((slot) => slot.exercise))
    const imported = chosen.filter((exercise) => exercise.source === 'IMPORTED')
    const ids = new Set(chosen.map((exercise) => exercise.id))
    const passedOver = catalogue.filter(
      (exercise) =>
        exercise.source !== 'IMPORTED' &&
        !ids.has(exercise.id) &&
        imported.some((lift) => lift.movementPattern === exercise.movementPattern),
    )
    expect(passedOver.map((exercise) => exercise.slug)).toEqual([])
    expect(imported.length).toBeLessThan(chosen.length / 4)
  })

  it.each([
    [DEFAULT_CONSTRAINTS.availableEquipment, 'romanian-deadlift'],
    [['MACHINE' as const], 'leverage-deadlift'],
    [['MACHINE' as const, 'CABLE' as const], 'cable-deadlifts'],
  ])('leads the hinge day with a deadlift: %o', async (availableEquipment, slug) => {
    const { days } = generateProgram({
      constraints: { ...DEFAULT_CONSTRAINTS, availableEquipment },
      catalogue: await getProgrammableCatalogue(),
      budgets: await getMuscleBudgets(),
    })
    const hinge = days
      .flatMap((day) => day.slots)
      .find((slot) => slot.role === 'ANCHOR' && slot.exercise.movementPattern === 'HINGE')
    expect(hinge?.exercise.slug).toBe(slug)
  })

  it('reads the budgets an admin has set rather than the built-in defaults', async () => {
    const budgets = await getMuscleBudgets()
    const stored = await db().muscleGroup.findUniqueOrThrow({ where: { muscle: 'CHEST' } })

    expect(budgets.CHEST).toEqual({
      floor: stored.weeklySetFloor,
      target: stored.weeklySetTarget,
      ceiling: stored.weeklySetCeiling,
    })
  })
})

describe.skipIf(!hasDatabase)('the report the engine gives about the real library', () => {
  /**
   * The per-session cap chooses where surplus volume goes before the clock has had its turn,
   * and the clock deletes slots from the bottom — often the very isolation slot that just
   * received the surplus. The program then reported "some quads volume moved to its second
   * session" while that session had ended up with *less* quads work than if the cap had never
   * run, and the day it came from had given the sets up for nothing.
   *
   * Only reproducible against the seeded catalogue, which is why the fixture-based engine
   * tests never saw it.
   */
  it('never claims a set landed somewhere the clock then emptied', async () => {
    const [catalogue, budgets] = await Promise.all([getProgrammableCatalogue(), getMuscleBudgets()])
    const problems: string[] = []

    for (const daysPerWeek of [3, 4, 5, 6] as const) {
      for (const sessionMinutes of [45, 60, 90] as const) {
        const program = generateProgram({
          constraints: { ...DEFAULT_CONSTRAINTS, daysPerWeek, sessionMinutes },
          catalogue,
          budgets,
        })

        for (const move of program.redistributed) {
          if (move.toDayIndex === null) continue
          const destination = program.days.find((day) => day.dayIndex === move.toDayIndex)

          // A day that received surplus must still hold a slot carrying more sets than its
          // role prescribes — that augmented slot *is* where the sets went. Checking merely
          // that the day trains the muscle would pass even when the augmented slot was cut,
          // because the anchor still trains it.
          const augmented = destination?.slots.some(
            (slot) =>
              slot.exercise.primaryMuscle === move.muscle &&
              slot.role !== 'ANCHOR' &&
              slot.targetSets > ROLE_PRESCRIPTION[slot.role].sets,
          )

          if (!augmented) {
            problems.push(
              `${daysPerWeek}d/${sessionMinutes}m: ${move.muscle} reported as moved to day ${move.toDayIndex}, which holds no augmented slot for it`,
            )
          }
        }
      }
    }

    expect(problems).toEqual([])
  }, 60_000)

  it('keeps every session inside its budget across the whole constraint space', async () => {
    const [catalogue, budgets] = await Promise.all([getProgrammableCatalogue(), getMuscleBudgets()])
    const over: string[] = []

    for (const daysPerWeek of [3, 4, 5, 6] as const) {
      for (const sessionMinutes of [45, 60, 90] as const) {
        const program = generateProgram({
          constraints: { ...DEFAULT_CONSTRAINTS, daysPerWeek, sessionMinutes },
          catalogue,
          budgets,
        })

        program.estimatedMinutesPerDay.forEach((minutes, index) => {
          if (minutes > sessionMinutes) {
            over.push(`${daysPerWeek}d/${sessionMinutes}m day ${index}: ${minutes}m`)
          }
        })
      }
    }

    expect(over).toEqual([])
  }, 60_000)
})
