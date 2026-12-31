import { describe, expect, it } from 'vitest'
import { selectionOptions } from '@test/fixtures/catalogue'
import type { SlotRole } from '@/lib/validation/domain'
import type { CatalogueExercise } from './catalogue'
import { newSelectionState, selectForPattern, type SelectionOptions } from './select'

/** Two rows that differ only in what a test is about. The imported slug sorts first. */
function row(slug: string, overrides: Partial<CatalogueExercise> = {}): CatalogueExercise {
  return {
    id: slug,
    slug,
    name: slug,
    movementPattern: 'VERTICAL_PRESS',
    primaryMuscle: 'FRONT_DELT',
    secondaryMuscles: [],
    equipment: 'DUMBBELL',
    fatigueCost: 2,
    isUnilateral: false,
    isStretchBiased: false,
    source: 'CORE',
    defaultRepLow: 6,
    defaultRepHigh: 12,
    ...overrides,
  }
}

const curated = row('seated-press')
const imported = row('anti-gravity-press', { source: 'IMPORTED' })

function pick(
  catalogue: readonly CatalogueExercise[],
  options: Partial<SelectionOptions> = {},
  used: readonly string[] = [],
  role: SlotRole = 'SECONDARY',
) {
  const state = newSelectionState()
  for (const id of used) state.used.add(id)
  return selectForPattern(
    'VERTICAL_PRESS',
    catalogue,
    state,
    { ...selectionOptions(), ...options },
    role,
  )?.slug
}

describe('choosing between a curated lift and an imported one', () => {
  it('takes the curated lift when nothing else separates them', () => {
    expect(pick([imported, curated])).toBe('seated-press')
  })

  it('counts a lift an admin added as curated', () => {
    expect(pick([imported, row('z-press', { source: 'MANUAL' })])).toBe('z-press')
    expect(pick([curated, row('a-press', { source: 'MANUAL' })])).toBe('a-press')
  })

  it('takes the imported lift when it is all the user can do', () => {
    expect(pick([imported])).toBe('anti-gravity-press')
    expect(pick([imported, curated], { excludedIds: new Set([curated.id]) })).toBe(
      'anti-gravity-press',
    )
  })

  it('takes an imported lift before repeating a curated one in the week', () => {
    expect(pick([imported, curated], {}, [curated.id])).toBe('anti-gravity-press')
  })

  it('takes an imported lift before one the last block ran', () => {
    expect(pick([imported, curated], { previousIds: new Set([curated.id]) })).toBe(
      'anti-gravity-press',
    )
  })

  it('takes an imported lift before a curated one that hurt', () => {
    expect(pick([imported, curated], { painfulIds: new Set([curated.id]) })).toBe(
      'anti-gravity-press',
    )
  })

  it('still looks for a stretched lift first', () => {
    expect(pick([{ ...imported, isStretchBiased: true }, curated])).toBe('anti-gravity-press')
  })

  it('still prefers the cheaper lift in a short session, and only there', () => {
    const cheaper = { ...imported, fatigueCost: 1 }
    expect(pick([cheaper, curated], { preferLowFatigue: true })).toBe('anti-gravity-press')
    expect(pick([cheaper, curated])).toBe('seated-press')
  })
})

describe('choosing an anchor', () => {
  const highRep = row('a-press', { defaultRepLow: 10, defaultRepHigh: 15 })
  const offTarget = row('b-press', { primaryMuscle: 'CHEST' })
  const suited = row('z-press')
  const anchor = (
    catalogue: readonly CatalogueExercise[],
    options: Partial<SelectionOptions> = {},
    used: readonly string[] = [],
  ) => pick(catalogue, options, used, 'ANCHOR')

  it('takes a lift trained in the anchor reps, and only for an anchor', () => {
    expect(anchor([highRep, suited])).toBe('z-press')
    expect(pick([highRep, suited])).toBe('a-press')
  })

  it('takes a lift that trains the target muscle, and only for an anchor', () => {
    expect(anchor([offTarget, suited])).toBe('z-press')
    expect(pick([offTarget, suited])).toBe('b-press')
  })

  it('puts the reps before the target muscle', () => {
    expect(anchor([highRep, offTarget])).toBe('b-press')
  })

  it('takes the closest rep range when nothing else separates them', () => {
    const closest = row('zz-press', { defaultRepLow: 5, defaultRepHigh: 8 })
    expect(anchor([suited, closest])).toBe('zz-press')
    expect(anchor([suited, { ...closest, source: 'IMPORTED' }])).toBe('z-press')
    expect(anchor([suited, { ...closest, fatigueCost: 3 }], { preferLowFatigue: true })).toBe(
      'z-press',
    )
  })

  it('suits the anchor before it looks for a stretched, cheap or unused lift', () => {
    const tempting = { ...highRep, isStretchBiased: true, fatigueCost: 1 }
    expect(anchor([tempting, suited], { preferLowFatigue: true }, [suited.id])).toBe('z-press')
  })

  it('takes a lift in other reps before one that hurt', () => {
    expect(anchor([highRep, suited], { painfulIds: new Set([suited.id]) })).toBe('a-press')
  })

  it('takes what there is when nothing suits', () => {
    expect(anchor([highRep])).toBe('a-press')
    expect(anchor([offTarget])).toBe('b-press')
  })
})

describe('a lift too hard for a new lifter', () => {
  const pullUp = row('weighted-pull-up', { isStretchBiased: true })
  const easier = row('z-pulldown')
  const beginner = { experience: 'BEGINNER' } as const

  it('gives way to an easier one, ahead of the stretch rule', () => {
    expect(pick([pullUp, easier], beginner)).toBe('z-pulldown')
    expect(pick([pullUp, easier], beginner, [], 'ANCHOR')).toBe('z-pulldown')
  })

  it('gives way even when the easier one is already in the week', () => {
    expect(pick([pullUp, easier], beginner, [easier.id])).toBe('z-pulldown')
  })

  it('is still chosen when nothing else covers the movement', () => {
    expect(pick([pullUp], beginner)).toBe('weighted-pull-up')
  })

  it('comes before a lift that hurt', () => {
    expect(pick([pullUp, easier], { ...beginner, painfulIds: new Set([easier.id]) })).toBe(
      'weighted-pull-up',
    )
  })

  it.each(['INTERMEDIATE', 'ADVANCED'] as const)('is an ordinary lift for %s', (experience) => {
    expect(pick([pullUp, easier], { experience })).toBe('weighted-pull-up')
  })
})
