import { describe, expect, it } from 'vitest'
import { composeWeek, MAX_SETS_PER_SLOT, MIN_SETS_PER_SLOT } from './compose'
import { applyVolumeAdjustments, findLowerFatigueVariant } from './adjust'
import { SPLIT_BY_DAYS } from './templates'
import { fullCatalogue, selectionOptions } from '@test/fixtures/catalogue'
import { PROGRAMMABLE_EQUIPMENT } from '@/lib/validation/domain'

const pushDay = () => {
  const { days } = composeWeek(SPLIT_BY_DAYS[6].days, fullCatalogue(), selectionOptions())
  const day = days[0]
  if (!day) throw new Error('expected a push day')
  return day
}

describe('applyVolumeAdjustments', () => {
  it('leaves the day alone when there is nothing to change', () => {
    const day = pushDay()
    const adjusted = applyVolumeAdjustments(day, new Map())
    expect(adjusted.map((slot) => slot.targetSets)).toEqual(
      day.slots.map((slot) => slot.targetSets),
    )
  })

  it('keeps the planned number alongside the adjusted one', () => {
    const day = pushDay()
    const adjusted = applyVolumeAdjustments(day, new Map([['TRICEPS', 2]]))
    const changed = adjusted.filter((slot) => slot.targetSets !== slot.plannedSets)

    expect(changed.length).toBeGreaterThan(0)
    expect(changed.every((slot) => slot.plannedSets === 3)).toBe(true)
  })

  it('adds the requested sets', () => {
    const day = pushDay()
    const before = total(day.slots, 'TRICEPS')
    const adjusted = applyVolumeAdjustments(day, new Map([['TRICEPS', 2]]))
    expect(total(adjusted, 'TRICEPS')).toBe(before + 2)
  })

  it('removes the requested sets', () => {
    const day = pushDay()
    const before = total(day.slots, 'TRICEPS')
    const adjusted = applyVolumeAdjustments(day, new Map([['TRICEPS', -2]]))
    expect(total(adjusted, 'TRICEPS')).toBe(before - 2)
  })

  it('never touches an anchor', () => {
    const day = pushDay()
    const adjusted = applyVolumeAdjustments(day, new Map([['CHEST', -2]]))
    const anchors = adjusted.filter((slot) => slot.role === 'ANCHOR')
    expect(anchors.every((slot) => slot.targetSets === slot.plannedSets)).toBe(true)
  })

  it('never drives a slot below the minimum worth doing', () => {
    const day = pushDay()
    const adjusted = applyVolumeAdjustments(day, new Map([['TRICEPS', -2]]))
    expect(adjusted.every((slot) => slot.targetSets >= MIN_SETS_PER_SLOT)).toBe(true)
  })

  it('never drives a slot above the per-slot maximum', () => {
    const day = pushDay()
    const adjusted = applyVolumeAdjustments(day, new Map([['TRICEPS', 2]]))
    expect(adjusted.every((slot) => slot.targetSets <= MAX_SETS_PER_SLOT)).toBe(true)
  })

  it('takes from isolation before secondary', () => {
    // Legs B is the day where one muscle holds both roles: the lunge is secondary quad
    // work and the leg extension is isolation quad work.
    const { days } = composeWeek(SPLIT_BY_DAYS[6].days, fullCatalogue(), selectionOptions())
    const legsB = days.find((day) => day.key === 'legsB')
    expect(legsB).toBeDefined()

    const roles = new Set(
      legsB!.slots.filter((slot) => slot.exercise.primaryMuscle === 'QUADS').map((s) => s.role),
    )
    expect(roles).toContain('SECONDARY')
    expect(roles).toContain('ISOLATION')

    const adjusted = applyVolumeAdjustments(legsB!, new Map([['QUADS', -1]]))
    const reduced = adjusted.find((slot) => slot.targetSets < slot.plannedSets)
    expect(reduced?.role).toBe('ISOLATION')
  })

  it('does nothing when the muscle has no adjustable slot on this day', () => {
    const day = pushDay()
    const adjusted = applyVolumeAdjustments(day, new Map([['HAMSTRINGS', 2]]))
    expect(adjusted.every((slot) => slot.targetSets === slot.plannedSets)).toBe(true)
  })
})

function total(
  slots: readonly { exercise: { primaryMuscle: string }; targetSets: number }[],
  muscle: string,
) {
  return slots
    .filter((slot) => slot.exercise.primaryMuscle === muscle)
    .reduce((sum, slot) => sum + slot.targetSets, 0)
}

describe('findLowerFatigueVariant', () => {
  const catalogue = fullCatalogue()
  const equipment = new Set(PROGRAMMABLE_EQUIPMENT)

  it('finds something gentler in the same pattern', () => {
    const squat = catalogue.find((exercise) => exercise.slug === 'barbell-back-squat')
    const gentler = findLowerFatigueVariant(squat!, catalogue, equipment)

    expect(gentler).not.toBeNull()
    expect(gentler?.movementPattern).toBe('SQUAT')
    expect(gentler!.fatigueCost).toBeLessThan(squat!.fatigueCost)
  })

  it('returns nothing rather than swapping for the sake of it', () => {
    const alreadyCheapest = catalogue.find((exercise) => exercise.slug === 'leg-extension')
    expect(findLowerFatigueVariant(alreadyCheapest!, catalogue, equipment)).toBeNull()
  })

  it('respects the equipment the user actually has', () => {
    const squat = catalogue.find((exercise) => exercise.slug === 'barbell-back-squat')
    const gentler = findLowerFatigueVariant(squat!, catalogue, new Set(['BARBELL']))
    expect(gentler).toBeNull()
  })
})

describe('findLowerFatigueVariant and the muscle it targets', () => {
  const catalogue = fullCatalogue()
  const equipment = new Set(PROGRAMMABLE_EQUIPMENT)

  /**
   * HINGE alone spans a Romanian deadlift (hamstrings), a conventional deadlift (back) and a
   * back extension (glutes). Matching on pattern only turned a sore-kneed lifter's four
   * hamstring sets into four glute sets while the ledger went on reporting hamstrings at
   * target.
   */
  it('never swaps a lift for one that trains a different muscle', () => {
    for (const exercise of catalogue) {
      const gentler = findLowerFatigueVariant(exercise, catalogue, equipment)
      if (!gentler) continue
      expect({ slug: exercise.slug, muscle: gentler.primaryMuscle }).toEqual({
        slug: exercise.slug,
        muscle: exercise.primaryMuscle,
      })
    }
  })

  it('leaves the Romanian deadlift on the hamstrings', () => {
    const rdl = catalogue.find((exercise) => exercise.slug === 'romanian-deadlift')
    const gentler = findLowerFatigueVariant(rdl!, catalogue, equipment)

    expect(gentler?.primaryMuscle).toBe('HAMSTRINGS')
    expect(gentler?.slug).not.toBe('back-extension')
  })
})
