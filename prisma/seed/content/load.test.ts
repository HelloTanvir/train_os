import { describe, expect, it } from 'vitest'
import {
  PATTERN_MUSCLES,
  REQUIRED_WEEKLY_PATTERNS,
  STRETCH_BIASED_PATTERNS,
} from '@/lib/program/patterns'
import {
  BUDGETED_MUSCLES,
  movementPatternSchema,
  PROGRAMMABLE_EQUIPMENT,
} from '@/lib/validation/domain'
import { loadCoreExercises } from './load'

const exercises = await loadCoreExercises()

describe('the canonical library', () => {
  it('loads and validates every file', () => {
    expect(exercises.length).toBeGreaterThanOrEqual(45)
  })

  it('only uses equipment the engine is allowed to select', () => {
    const allowed = new Set<string>(PROGRAMMABLE_EQUIPMENT)
    const strays = exercises.filter((e) => !allowed.has(e.equipment))
    expect(strays.map((e) => e.slug)).toEqual([])
  })

  it('gives every movement pattern at least one exercise', () => {
    const covered = new Set(exercises.map((e) => e.movementPattern))
    const missing = movementPatternSchema.options.filter((p) => !covered.has(p))
    expect(missing).toEqual([])
  })

  it('makes every budgeted muscle the primary target of something', () => {
    const primaries = new Set(exercises.map((e) => e.primaryMuscle))
    const missing = BUDGETED_MUSCLES.filter((m) => !primaries.has(m))
    expect(missing).toEqual([])
  })

  it('labels each exercise with a muscle the pattern actually trains', () => {
    const wrong = exercises.filter((e) => {
      const { primary, secondary } = PATTERN_MUSCLES[e.movementPattern]
      return e.primaryMuscle !== primary && !secondary.includes(e.primaryMuscle as never)
    })
    expect(wrong.map((e) => `${e.slug} (${e.primaryMuscle} for ${e.movementPattern})`)).toEqual([])
  })

  it('offers a stretch-biased option for every pattern that has one', () => {
    const covered = new Set(exercises.map((e) => e.movementPattern))
    const missing = STRETCH_BIASED_PATTERNS.filter((p) => !covered.has(p))
    expect(missing).toEqual([])
  })
})

describe('equipment coverage — the no-barbell case', () => {
  it.each(REQUIRED_WEEKLY_PATTERNS)('offers a non-barbell option for %s', (pattern) => {
    const options = exercises.filter(
      (e) => e.movementPattern === pattern && e.equipment !== 'BARBELL',
    )
    expect(options.map((e) => e.slug).length).toBeGreaterThan(0)
  })

  it.each(REQUIRED_WEEKLY_PATTERNS)(
    'offers something for %s in a dumbbell-and-bodyweight-only gym',
    (pattern) => {
      const options = exercises.filter(
        (e) =>
          e.movementPattern === pattern &&
          (e.equipment === 'DUMBBELL' || e.equipment === 'BODYWEIGHT'),
      )
      expect(options.map((e) => e.slug).length).toBeGreaterThan(0)
    },
  )
})

describe('coaching depth', () => {
  it('gives at least thirty lifts the full treatment', () => {
    expect(exercises.filter((e) => e.guide.depth === 'FULL')).toHaveLength(32)
  })

  it('never repeats a cue label within one exercise', () => {
    const offenders = exercises.filter(
      (e) => new Set(e.guide.cues.map((c) => c.label)).size !== e.guide.cues.length,
    )
    expect(offenders.map((e) => e.slug)).toEqual([])
  })

  it('never repeats identical cue text across the whole library', () => {
    const seen = new Map<string, string>()
    const duplicates: string[] = []
    for (const exercise of exercises) {
      for (const cue of exercise.guide.cues) {
        const key = cue.text.toLowerCase()
        const owner = seen.get(key)
        if (owner) duplicates.push(`${exercise.slug} repeats ${owner}`)
        else seen.set(key, exercise.slug)
      }
    }
    expect(duplicates).toEqual([])
  })
})
