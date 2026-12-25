import { describe, expect, it } from 'vitest'
import { SPLIT_BY_DAYS, dayTemplate } from '@/lib/program/templates'
import { importExercises } from '../import'
import { jointLoadsFor, SCORED_SLUGS } from './joint-load'
import { loadCoreExercises } from './load'

const core = await loadCoreExercises()
const { exercises: imported } = importExercises(core)
const programmable = [...core, ...imported.filter((exercise) => exercise.isProgrammable)]

const anchorPatterns = new Set(
  Object.values(SPLIT_BY_DAYS)
    .flatMap((split) => split.days)
    .flatMap((key) => dayTemplate(key).slots)
    .filter((slot) => slot.role === 'ANCHOR')
    .map((slot) => slot.pattern),
)

describe('joint loads', () => {
  const canBeAnchor = programmable
    .filter((exercise) => exercise.movementPattern && anchorPatterns.has(exercise.movementPattern))
    .map((exercise) => exercise.slug)

  it('scores every lift the engine can place in an anchor slot', () => {
    const scored = new Set(SCORED_SLUGS)
    expect(canBeAnchor.filter((slug) => !scored.has(slug))).toEqual([])
  })

  it('scores nothing else, so a typo or a renamed lift cannot sit here unnoticed', () => {
    const known = new Set(canBeAnchor)
    expect(SCORED_SLUGS.filter((slug) => !known.has(slug))).toEqual([])
  })

  it('leaves an unscored lift null rather than gentle', () => {
    expect(new Set(Object.values(jointLoadsFor('leg-extension')))).toEqual(new Set([null]))
  })
})
