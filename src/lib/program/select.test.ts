import { describe, expect, it } from 'vitest'
import { selectionOptions } from '@test/fixtures/catalogue'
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
    ...overrides,
  }
}

const curated = row('seated-press')
const imported = row('anti-gravity-press', { source: 'IMPORTED' })

function pick(
  catalogue: readonly CatalogueExercise[],
  options: Partial<SelectionOptions> = {},
  used: readonly string[] = [],
) {
  const state = newSelectionState()
  for (const id of used) state.used.add(id)
  return selectForPattern('VERTICAL_PRESS', catalogue, state, {
    ...selectionOptions(),
    ...options,
  })?.slug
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
