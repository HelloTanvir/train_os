import { describe, expect, it } from 'vitest'
import { chooseGentlerLift } from '@/lib/program/adjust'
import { SPLIT_BY_DAYS, dayTemplate } from '@/lib/program/templates'
import { JOINT_LOAD_FIELD, jointSchema, PROGRAMMABLE_EQUIPMENT } from '@/lib/validation/domain'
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
  const slugs = programmable.map((exercise) => exercise.slug)
  const canBeAnchor = programmable
    .filter((exercise) => exercise.movementPattern && anchorPatterns.has(exercise.movementPattern))
    .map((exercise) => exercise.slug)

  it('scores every lift the engine can choose', () => {
    const scored = new Set(SCORED_SLUGS)
    expect(slugs.filter((slug) => !scored.has(slug))).toEqual([])
  })

  it('scores nothing else, so a typo or a renamed lift cannot sit here unnoticed', () => {
    const known = new Set(slugs)
    expect(SCORED_SLUGS.filter((slug) => !known.has(slug))).toEqual([])
  })

  /** Over the whole library, because the engine's own tests see only the hand-written lifts. */
  it('never leads a swap to a lift that asks more of the joint, or to a flye', () => {
    const catalogue = programmable.map((exercise) => ({
      ...exercise,
      id: exercise.slug,
      movementPattern: exercise.movementPattern!,
      isStretchBiased: false,
      defaultRepLow:
        'defaultRepRange' in exercise ? exercise.defaultRepRange.low : exercise.defaultRepLow,
      defaultRepHigh:
        'defaultRepRange' in exercise ? exercise.defaultRepRange.high : exercise.defaultRepHigh,
      source: 'defaultRepRange' in exercise ? ('CORE' as const) : ('IMPORTED' as const),
      ...jointLoadsFor(exercise.slug),
    }))
    const everything = new Set(PROGRAMMABLE_EQUIPMENT)
    const wrong: string[] = []

    for (const exercise of catalogue.filter((entry) => canBeAnchor.includes(entry.slug))) {
      for (const joint of jointSchema.options) {
        const slot = { exercise, repRangeLow: 5, repRangeHigh: 8 }
        const { to } = chooseGentlerLift(slot, catalogue, everything, joint)
        if (!to) continue
        const field = JOINT_LOAD_FIELD[joint]
        const after = jointLoadsFor(to.slug)[field] ?? Infinity
        const before = exercise[field] ?? 0
        if (after > before || /fly/.test(to.slug)) {
          wrong.push(`${exercise.slug} -> ${to.slug} for ${joint}`)
        }
      }
    }
    expect(wrong).toEqual([])
  })

  it('leaves an unscored lift null rather than gentle', () => {
    expect(new Set(Object.values(jointLoadsFor('no-such-lift')))).toEqual(new Set([null]))
  })
})
