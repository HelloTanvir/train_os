import { describe, expect, it } from 'vitest'
import { composeWeek, MAX_SETS_PER_SLOT, MIN_SETS_PER_SLOT } from './compose'
import {
  alternativesFor,
  applyVolumeAdjustments,
  chooseGentlerLift,
  findLowerFatigueVariant,
  planJointPainSwaps,
  replacedLifts,
  swapsFor,
} from './adjust'
import { SPLIT_BY_DAYS } from './templates'
import { fullCatalogue, selectionOptions } from '@test/fixtures/catalogue'
import {
  PROGRAMMABLE_EQUIPMENT,
  type Equipment,
  type Experience,
  type Joint,
  type JointLoads,
} from '@/lib/validation/domain'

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

const catalogue = fullCatalogue()
const everything = new Set(PROGRAMMABLE_EQUIPMENT)
type Candidate = (typeof catalogue)[number]

function lift(slug: string): Candidate {
  const found = catalogue.find((exercise) => exercise.slug === slug)
  if (!found) throw new Error(`No exercise ${slug}`)
  return found
}

/** What replaces a lift in an anchor slot. */
function variantOf(
  exercise: Candidate,
  { from = catalogue, equipment = everything as ReadonlySet<Equipment> } = {},
) {
  return findLowerFatigueVariant({ exercise, repRangeLow: 5, repRangeHigh: 8 }, from, equipment)
}

describe('findLowerFatigueVariant', () => {
  it('steps down one level at a time', () => {
    const first = variantOf(lift('barbell-bench-press'))
    expect(first?.slug).toBe('dumbbell-bench-press')
    expect(variantOf(first!)?.slug).toBe('machine-chest-press')
  })

  it('skips a level the equipment cannot fill', () => {
    const equipment = new Set<Equipment>(['BARBELL', 'MACHINE'])
    expect(variantOf(lift('barbell-bench-press'), { equipment })?.slug).toBe('machine-chest-press')
  })

  it('returns nothing rather than swapping for the sake of it', () => {
    expect(variantOf(lift('leg-extension'))).toBeNull()
  })

  it('respects the equipment the user actually has', () => {
    const equipment = new Set<Equipment>(['BARBELL'])
    expect(variantOf(lift('barbell-back-squat'), { equipment })).toBeNull()
  })

  it('keeps the lift when all that is left is a flye the slot would load for five reps', () => {
    expect(lift('low-to-high-cable-fly').fatigueCost).toBeLessThan(
      lift('incline-dumbbell-press').fatigueCost,
    )
    expect(variantOf(lift('incline-dumbbell-press'))).toBeNull()
  })

  it('takes a bodyweight lift only when nothing loadable is as gentle', () => {
    const bodyweight = {
      ...lift('hack-squat'),
      id: 'air',
      slug: 'air-squat',
      equipment: 'BODYWEIGHT' as const,
    }
    const from = [...catalogue, bodyweight]
    expect(variantOf(lift('barbell-back-squat'), { from })?.slug).toBe('hack-squat')

    const equipment = new Set<Equipment>(['BARBELL', 'BODYWEIGHT'])
    expect(variantOf(lift('barbell-back-squat'), { from, equipment })?.slug).toBe('air-squat')
  })

  it('prefers a curated lift to an imported one, however well its reps fit', () => {
    const imported = {
      ...lift('hack-squat'),
      id: 'imported',
      slug: 'a-squat',
      source: 'IMPORTED' as const,
      defaultRepLow: 5,
      defaultRepHigh: 8,
    }
    const from = [...catalogue, imported]
    expect(variantOf(lift('barbell-back-squat'), { from })?.slug).toBe('hack-squat')
  })
})

describe('alternativesFor', () => {
  const offered = (
    exercise: Candidate,
    { from = catalogue, equipment = everything as ReadonlySet<Equipment> } = {},
  ) =>
    alternativesFor({ exercise, repRangeLow: 5, repRangeHigh: 8 }, from, equipment).map(
      (entry) => entry.slug,
    )

  it('offers the same muscle and movement on the equipment the user has', () => {
    expect(offered(lift('barbell-bench-press'))).toEqual([
      'dumbbell-bench-press',
      'machine-chest-press',
      'weighted-dip',
    ])
    expect(
      offered(lift('barbell-bench-press'), { equipment: new Set<Equipment>(['DUMBBELL']) }),
    ).toEqual(['dumbbell-bench-press'])
    expect(offered(lift('barbell-bench-press'), { equipment: new Set() })).toEqual([])
  })

  it('puts other equipment before more of what is taken, and imported lifts last', () => {
    const copy = (slug: string, source: Candidate['source']) => ({
      ...lift('hack-squat'),
      id: slug,
      slug,
      source,
    })
    const from = [copy('a-imported', 'IMPORTED'), copy('b-machine', 'CORE'), lift('goblet-squat')]
    expect(
      alternativesFor(
        { exercise: lift('leg-press'), repRangeLow: 8, repRangeHigh: 12 },
        from,
        everything,
      ).map((entry) => entry.slug),
    ).toEqual(['goblet-squat', 'b-machine', 'a-imported'])
  })

  it('stops at six', () => {
    const many = Array.from({ length: 9 }, (_, index) => ({
      ...lift('hack-squat'),
      id: `squat-${index}`,
      slug: `squat-${index}`,
    }))
    expect(offered(lift('barbell-back-squat'), { from: many })).toHaveLength(6)
  })
})

describe('blaming lifts for joint pain after a swap for the day', () => {
  const plan = { named: ['press', 'row'], guessed: ['press', 'row'] }
  const pick = (painful: string[], replaced: string[]) =>
    swapsFor(plan, painful, replaced, (id) => id)

  it('counts a lift as replaced only when every set was another lift', () => {
    expect(
      replacedLifts([
        { plannedId: 'press', performedIds: ['dip', 'dip'] },
        { plannedId: 'row', performedIds: ['row', 'pulldown'] },
        { plannedId: 'curl', performedIds: [] },
      ]),
    ).toEqual(['press'])
  })

  it('leaves it out of a guess, but not when the user names it', () => {
    expect(pick([], ['press'])).toEqual(['row'])
    expect(pick(['press'], ['press'])).toEqual(['press'])
  })
})

describe('chooseGentlerLift', () => {
  const choose = (
    exercise: Candidate,
    joint: Joint | null,
    { from = catalogue, equipment = everything as ReadonlySet<Equipment>, isNamed = false } = {},
  ) => {
    const slot = { exercise, repRangeLow: 5, repRangeHigh: 8 }
    const { to, outcome } = chooseGentlerLift(slot, from, equipment, joint, isNamed)
    return [to?.slug ?? null, outcome]
  }
  const rescored = (slug: string, loads: Partial<JointLoads>) =>
    catalogue.map((entry) => (entry.slug === slug ? { ...entry, ...loads } : entry))

  it('takes the lift that asks least of the joint, not just the next one down', () => {
    expect(choose(lift('barbell-back-squat'), 'KNEE')).toEqual(['leg-press', 'SPARES_JOINT'])
    expect(choose(lift('barbell-back-squat'), 'LOWER_BACK')).toEqual(['hack-squat', 'SPARES_JOINT'])
  })

  it('leaves a lift alone when it asks little of the joint', () => {
    expect(choose(lift('barbell-row'), 'SHOULDER')).toEqual([null, 'NOT_INVOLVED'])
  })

  it('never waves off a lift the user named, whatever it scores', () => {
    expect(choose(lift('barbell-row'), 'SHOULDER', { isNamed: true })).toEqual([
      'single-arm-dumbbell-row',
      'LESS_TIRING',
    ])
  })

  it('can move sideways in fatigue, but never to a more tiring lift', () => {
    expect(choose(lift('hack-squat'), 'KNEE')).toEqual(['leg-press', 'SPARES_JOINT'])
    const from = rescored('barbell-back-squat', { kneeLoad: 1 })
    expect(choose(lift('hack-squat'), 'KNEE', { from })).toEqual(['leg-press', 'SPARES_JOINT'])
  })

  it('falls back to a less tiring lift when none asks less of the joint', () => {
    expect(choose(lift('dumbbell-bench-press'), 'SHOULDER')).toEqual([
      'machine-chest-press',
      'LESS_TIRING',
    ])
  })

  it('never falls back to a lift that asks more of the joint', () => {
    const equipment = new Set<Equipment>(['BARBELL', 'BODYWEIGHT'])
    expect(variantOf(lift('barbell-bench-press'), { equipment })?.slug).toBe('weighted-dip')
    expect(choose(lift('barbell-bench-press'), 'ELBOW', { equipment })).toEqual([
      null,
      'NOTHING_GENTLER',
    ])
  })

  it('never offers an unscored lift for a named joint', () => {
    const from = rescored('leg-press', { kneeLoad: null })
    expect(choose(lift('barbell-back-squat'), 'KNEE', { from })).toEqual([
      'hack-squat',
      'LESS_TIRING',
    ])
  })

  it('uses fatigue alone when no joint is named or the lift itself is unscored', () => {
    const squat = lift('barbell-back-squat')
    expect(choose(squat, null)).toEqual(['hack-squat', 'LESS_TIRING'])
    const from = rescored('barbell-back-squat', { kneeLoad: null })
    expect(choose(squat, 'KNEE', { from })).toEqual(['hack-squat', 'LESS_TIRING'])
  })
})

describe('findLowerFatigueVariant and the muscle it targets', () => {
  /**
   * HINGE alone spans a Romanian deadlift (hamstrings), a conventional deadlift (back) and a
   * back extension (glutes). Matching on pattern only turned a sore-kneed lifter's four
   * hamstring sets into four glute sets while the ledger went on reporting hamstrings at
   * target.
   */
  it('never swaps a lift for one that trains a different muscle', () => {
    for (const exercise of catalogue) {
      const gentler = variantOf(exercise)
      if (!gentler) continue
      expect({ slug: exercise.slug, muscle: gentler.primaryMuscle }).toEqual({
        slug: exercise.slug,
        muscle: exercise.primaryMuscle,
      })
    }
  })

  it('leaves the Romanian deadlift on the hamstrings', () => {
    const gentler = variantOf(lift('romanian-deadlift'))

    expect(gentler?.primaryMuscle).toBe('HAMSTRINGS')
    expect(gentler?.slug).not.toBe('back-extension')
  })
})

describe('joint-pain swaps for a new lifter', () => {
  const curl = (slug: string, kneeLoad: number, fatigueCost: number): Candidate => ({
    ...lift('lying-leg-curl'),
    id: slug,
    slug,
    kneeLoad,
    fatigueCost,
  })
  const hurts = curl('sore-curl', 3, 3)
  const swap = (from: Candidate[], experience: Experience) => {
    const slot = { exercise: hurts, repRangeLow: 8, repRangeHigh: 12, role: 'SECONDARY' as const }
    const plan = planJointPainSwaps([slot], [hurts, ...from], everything, 'KNEE', experience)
    return [plan.named[0]!.to?.slug, plan.named[0]!.outcome]
  }
  const hard = curl('nordic-hamstring-curl', 1, 3)

  it('take an easier lift that also spares the joint', () => {
    const easier = curl('z-curl', 2, 3)
    expect(swap([hard, easier], 'BEGINNER')).toEqual(['z-curl', 'SPARES_JOINT'])
    expect(swap([hard, easier], 'INTERMEDIATE')).toEqual(['nordic-hamstring-curl', 'SPARES_JOINT'])
  })

  it('still put the joint before how hard the lift is', () => {
    const sameLoad = curl('z-curl', 3, 1)
    expect(swap([hard, sameLoad], 'BEGINNER')).toEqual(['nordic-hamstring-curl', 'SPARES_JOINT'])
  })

  it('take the hard lift when nothing else is gentler', () => {
    expect(swap([hard], 'BEGINNER')).toEqual(['nordic-hamstring-curl', 'SPARES_JOINT'])
  })
})
