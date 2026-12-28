import { describe, expect, it } from 'vitest'
import { loadCoreExercises } from '../content/load'
import { importExercises } from './index'

const core = await loadCoreExercises()
const identities = core.map((exercise) => ({
  slug: exercise.slug,
  name: exercise.name,
  equipment: exercise.equipment,
}))
const { exercises, report } = importExercises(identities)

describe('the import', () => {
  it('reads the whole dataset', () => {
    expect(report.read).toBeGreaterThan(800)
  })

  it('accounts for every row it read', () => {
    expect(
      report.imported +
        report.supersededByCore.length +
        report.droppedAsDuplicate +
        report.droppedWithoutMuscle,
    ).toBe(report.read)
  })

  it('gives every imported exercise a unique slug', () => {
    const slugs = exercises.map((exercise) => exercise.slug)
    expect(slugs.filter((slug, index) => slugs.indexOf(slug) !== index)).toEqual([])
  })

  /**
   * The one that bit. The slug is the upsert key, so an imported row sharing a canonical
   * slug does not sit beside it — it overwrites it, renaming a hand-authored lift and leaving
   * its full guide attached to a row that no longer describes it. Matching only on name plus
   * equipment let three through.
   */
  it('never lets an imported slug collide with a canonical one', () => {
    const canonical = new Set(core.map((exercise) => exercise.slug))
    const collisions = exercises.filter((exercise) => canonical.has(exercise.slug))
    expect(collisions.map((exercise) => `${exercise.slug} <- ${exercise.name}`)).toEqual([])
  })

  it('supersedes the imported version of a lift we wrote a guide for', () => {
    expect(report.supersededByCore).toContain('Romanian Deadlift')
    expect(report.supersededByCore).toContain('Dumbbell Bench Press')
  })

  it.each(['leverage-deadlift', 'cable-deadlifts'])('still credits the quads for %s', (slug) => {
    const deadlift = exercises.find((exercise) => exercise.slug === slug)
    expect(deadlift).toMatchObject({ primaryMuscle: 'HAMSTRINGS', isProgrammable: true })
    expect(deadlift?.secondaryMuscles).toContain('QUADS')
  })

  it('only offers side delt lifts for a lateral raise slot', () => {
    const raises = exercises.filter((exercise) => exercise.movementPattern === 'LATERAL_RAISE')
    expect(raises.length).toBeGreaterThan(0)
    expect(raises.filter((exercise) => exercise.primaryMuscle !== 'SIDE_DELT')).toEqual([])
  })

  it.each(['bent-over-low-pulley-side-lateral', 'lying-one-arm-lateral-raise'])(
    'keeps %s available as rear delt work',
    (slug) => {
      expect(exercises.find((exercise) => exercise.slug === slug)).toMatchObject({
        movementPattern: 'REAR_DELT',
        primaryMuscle: 'REAR_DELT',
        isProgrammable: true,
      })
    },
  )

  it('marks a vetted subset programmable and leaves the rest browsable', () => {
    expect(report.programmable).toBeGreaterThan(150)
    expect(report.programmable).toBeLessThan(report.imported / 2)
  })

  it('never marks anything programmable without a movement pattern', () => {
    const orphans = exercises.filter(
      (exercise) => exercise.isProgrammable && exercise.movementPattern === null,
    )
    expect(orphans.map((exercise) => exercise.name)).toEqual([])
  })

  it('never marks anything programmable on equipment the engine cannot build around', () => {
    const strays = exercises.filter(
      (exercise) =>
        exercise.isProgrammable &&
        !['BARBELL', 'DUMBBELL', 'MACHINE', 'CABLE', 'BODYWEIGHT'].includes(exercise.equipment),
    )
    expect(strays.map((exercise) => exercise.name)).toEqual([])
  })

  it('never leaves an exercise without a primary muscle', () => {
    expect(exercises.every((exercise) => Boolean(exercise.primaryMuscle))).toBe(true)
  })
})
