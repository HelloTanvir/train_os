import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { scriptDb } from '../../scripts/db'
import { runSeed } from './run'

/**
 * The seed's promise is that re-running it never overwrites an admin edit. That promise
 * only means anything if it is tested against a real database with real rows in it, because
 * the failure mode is silent: the second run reverts corrections nobody notices are gone
 * until weeks later.
 */
const hasDatabase = Boolean(process.env.DATABASE_URL)

const MANUAL_SLUG = 'seed-test-hand-added-lift'

describe.skipIf(!hasDatabase).sequential('the seed', () => {
  beforeAll(async () => {
    await scriptDb.exercise.deleteMany({ where: { slug: MANUAL_SLUG } })
    await runSeed()
  }, 120_000)

  afterAll(async () => {
    await scriptDb.exercise.deleteMany({ where: { slug: MANUAL_SLUG } })
  })

  it('lands the canonical library and the import', async () => {
    const total = await scriptDb.exercise.count()
    expect(total).toBeGreaterThan(800)

    const core = await scriptDb.exercise.count({ where: { source: 'CORE' } })
    expect(core).toBeGreaterThanOrEqual(50)
  })

  /**
   * Every row the seed says it wrote is a row that exists. Three imported exercises used to
   * share a slug with a canonical one and overwrite it instead of landing beside it, and the
   * only symptom was a count three lower than the summary claimed.
   */
  it('writes exactly as many rows as it reports', async () => {
    const summary = await runSeed()
    const total = await scriptDb.exercise.count({ where: { source: { not: 'MANUAL' } } })
    expect(total).toBe(summary.coreWritten + summary.importedWritten)
  }, 120_000)

  it('leaves every canonical lift with the name it was authored under', async () => {
    const flatPress = await scriptDb.exercise.findUniqueOrThrow({
      where: { slug: 'dumbbell-bench-press' },
    })
    expect(flatPress).toMatchObject({ name: 'Flat dumbbell press', source: 'CORE' })
  })

  it('marks a vetted subset programmable and leaves the rest browsable', async () => {
    const programmable = await scriptDb.exercise.count({ where: { isProgrammable: true } })
    const total = await scriptDb.exercise.count()

    expect(programmable).toBeGreaterThan(150)
    expect(programmable).toBeLessThan(total / 2)
  })

  it('never marks anything programmable without a movement pattern', async () => {
    const orphans = await scriptDb.exercise.count({
      where: { isProgrammable: true, movementPattern: null },
    })
    expect(orphans).toBe(0)
  })

  it('seeds a budget for every muscle the ledger reports on', async () => {
    expect(await scriptDb.muscleGroup.count()).toBe(12)
  })

  it('gives the canonical lifts real coaching depth', async () => {
    const full = await scriptDb.exerciseGuide.count({ where: { depth: 'FULL' } })
    expect(full).toBeGreaterThanOrEqual(30)
  })

  /**
   * Counts only the rows the seed owns. A MANUAL exercise is by definition one the seed
   * cannot touch, so including hand-added rows here would measure whatever else happened to
   * be in the database rather than whether the seed is idempotent.
   */
  const seededCounts = async () => ({
    exercises: await scriptDb.exercise.count({ where: { source: { not: 'MANUAL' } } }),
    guides: await scriptDb.exerciseGuide.count({
      where: { exercise: { source: { not: 'MANUAL' } } },
    }),
    media: await scriptDb.exerciseMedia.count({
      where: { exercise: { source: { not: 'MANUAL' } } },
    }),
  })

  it('is idempotent — a second run changes no row counts', async () => {
    const before = await seededCounts()
    await runSeed()
    expect(await seededCounts()).toEqual(before)
  }, 120_000)

  it('leaves an admin’s edited field alone and refreshes the rest', async () => {
    const slug = 'barbell-bench-press'
    await scriptDb.exercise.update({
      where: { slug },
      data: {
        name: 'Bench press (our name for it)',
        fatigueCost: 1,
        editedFields: ['name'],
        editedAt: new Date(),
      },
    })

    await runSeed()

    const after = await scriptDb.exercise.findUniqueOrThrow({ where: { slug } })
    expect(after.name).toBe('Bench press (our name for it)')
    // fatigueCost was not in editedFields, so the seed is entitled to put it back.
    expect(after.fatigueCost).toBe(3)

    await scriptDb.exercise.update({
      where: { slug },
      data: { editedFields: [], editedAt: null },
    })
    await runSeed()
    expect((await scriptDb.exercise.findUniqueOrThrow({ where: { slug } })).name).toBe(
      'Barbell bench press',
    )
  }, 180_000)

  it('scores a lift for joint load and keeps an admin’s correction', async () => {
    const slug = 'leg-press'
    const seeded = await scriptDb.exercise.findUniqueOrThrow({ where: { slug } })
    expect(seeded).toMatchObject({ kneeLoad: 2, lowerBackLoad: 1 })

    await scriptDb.exercise.update({
      where: { slug },
      data: { kneeLoad: 3, lowerBackLoad: 3, editedFields: ['kneeLoad'] },
    })
    await runSeed()

    const after = await scriptDb.exercise.findUniqueOrThrow({ where: { slug } })
    expect(after).toMatchObject({ kneeLoad: 3, lowerBackLoad: 1 })

    await scriptDb.exercise.update({ where: { slug }, data: { kneeLoad: 2, editedFields: [] } })
  }, 180_000)

  it('never puts its own drawing back over a clip an admin uploaded', async () => {
    const { id } = await scriptDb.exercise.findUniqueOrThrow({ where: { slug: 'leg-press' } })
    const slot = { exerciseId_order: { exerciseId: id, order: 0 } }
    const drawn = await scriptDb.exerciseMedia.findUniqueOrThrow({ where: slot })
    expect(drawn.storagePath).toMatch(/^\/demonstrations\/leg-press\.svg\?v=/)

    const upload = 'https://storage.test/exercise-media/leg-press/0.mp4'
    await scriptDb.exerciseMedia.update({ where: slot, data: { storagePath: upload } })
    await scriptDb.exercise.update({ where: { id }, data: { editedFields: ['media'] } })
    await runSeed()
    expect((await scriptDb.exerciseMedia.findUniqueOrThrow({ where: slot })).storagePath).toBe(
      upload,
    )

    // Handed back to the seed, the drawing returns.
    await scriptDb.exercise.update({ where: { id }, data: { editedFields: [] } })
    await runSeed()
    expect((await scriptDb.exerciseMedia.findUniqueOrThrow({ where: slot })).storagePath).toBe(
      drawn.storagePath,
    )
  }, 180_000)

  it('puts its drawing of an imported lift before the photos', async () => {
    const { media } = await scriptDb.exercise.findUniqueOrThrow({
      where: { slug: 'butterfly' },
      select: { media: { orderBy: { order: 'asc' } } },
    })
    expect(media.map((item) => item.kind)).toEqual(['LOOP', 'IMAGE', 'IMAGE'])
    expect(media[0]?.storagePath).toMatch(/^\/demonstrations\/butterfly\.svg\?v=/)
  })

  it('moves the photos along when a drawing arrives or goes', async () => {
    const { id, media } = await scriptDb.exercise.findUniqueOrThrow({
      where: { slug: 'butterfly' },
      select: { id: true, media: { orderBy: { order: 'asc' } } },
    })
    const seeded = media.map(({ kind, order, storagePath }) => ({
      exerciseId: id,
      kind,
      order,
      storagePath,
    }))
    const photos = seeded.slice(1).map((photo, order) => ({ ...photo, order }))
    const extra = { ...photos[0]!, order: 3, storagePath: 'https://photos.test/gone.jpg' }

    for (const before of [photos, [...photos, { ...seeded[0]!, order: 2 }, extra]]) {
      await scriptDb.exerciseMedia.deleteMany({ where: { exerciseId: id } })
      await scriptDb.exerciseMedia.createMany({ data: before })
      await runSeed()

      const after = await scriptDb.exerciseMedia.findMany({
        where: { exerciseId: id },
        orderBy: { order: 'asc' },
      })
      expect(after.map((item) => item.storagePath)).toEqual(seeded.map((item) => item.storagePath))
    }
  }, 180_000)

  it('refuses a joint load outside 1 to 3', async () => {
    for (const kneeLoad of [0, 4]) {
      await expect(
        scriptDb.exercise.update({ where: { slug: 'leg-press' }, data: { kneeLoad } }),
      ).rejects.toThrow('Exercise_joint_load_range')
    }
  })

  it('never touches an exercise an admin created by hand', async () => {
    await scriptDb.exercise.create({
      data: {
        slug: MANUAL_SLUG,
        name: 'A lift the owner picked up somewhere',
        source: 'MANUAL',
        primaryMuscle: 'CHEST',
        equipment: 'DUMBBELL',
        movementPattern: 'HORIZONTAL_PRESS',
        defaultRepLow: 8,
        defaultRepHigh: 12,
        isProgrammable: true,
        status: 'PUBLISHED',
      },
    })

    await runSeed()

    const after = await scriptDb.exercise.findUniqueOrThrow({ where: { slug: MANUAL_SLUG } })
    expect(after.name).toBe('A lift the owner picked up somewhere')
    expect(after.source).toBe('MANUAL')
  }, 120_000)
})
