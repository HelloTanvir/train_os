import { afterEach, describe, expect, it } from 'vitest'
import { generateProgram } from '@/lib/program/generate'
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
