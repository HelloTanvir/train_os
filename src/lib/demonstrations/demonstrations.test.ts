import { describe, expect, it } from 'vitest'
import { loadCoreExercises } from '../../../prisma/seed/content/load'
import { importExercises } from '../../../prisma/seed/import'
import { DEMONSTRATIONS, drawDemonstration } from '.'
import { STEPS } from './draw'

const core = await loadCoreExercises()
const { exercises: imported } = importExercises(core)
const known = new Map([...core, ...imported].map((exercise) => [exercise.slug, exercise]))

describe('the drawn demonstrations', () => {
  it('cover every exercise a plan can choose', () => {
    const choices = [...core, ...imported.filter((exercise) => exercise.isProgrammable)]
    const missing = choices.filter((exercise) => !DEMONSTRATIONS.has(exercise.slug))
    expect(missing.map((exercise) => exercise.slug)).toEqual([])
  })

  it('are all of exercises in the library', () => {
    expect([...DEMONSTRATIONS.keys()].filter((slug) => !known.has(slug))).toEqual([])
  })

  it('draw nothing for an exercise Ledger does not know', () => {
    expect(drawDemonstration('no-such-lift')).toBeNull()
  })
})

describe.each([...DEMONSTRATIONS])('%s', (slug, demonstration) => {
  const { scene, works, steps = STEPS } = demonstration
  // Twice as often as the drawing does, to see what happens between two of its poses.
  const scenes = Array.from({ length: steps * 2 + 1 }, (_, index) =>
    scene(index / (steps * 2), works),
  )
  const drawing = drawDemonstration(slug) ?? ''

  it('shows the muscle the exercise is filed under', () => {
    expect(works).toContain(known.get(slug)?.primaryMuscle)
    expect(drawing).toContain('fill="#f5b301"')
  })

  it('is made of the same parts all the way through, and moves', () => {
    const [first] = scenes
    for (const parts of scenes) {
      expect(parts.map((part) => part.svg)).toEqual(first?.map((part) => part.svg))
    }
    expect(drawing).toContain('@keyframes')
    expect(drawing).not.toMatch(/NaN|undefined|Infinity/)
  })

  it('never stretches a limb or lets a joint jump', () => {
    const limbs = (index: number) =>
      (scenes[index] ?? []).filter((part) => /fill="#(?:d9cfc0|8d8375)"/.test(part.svg))
    for (const index of scenes.keys()) {
      for (const [at, limb] of limbs(index).entries()) {
        expect(limb.stretch).toBeLessThanOrEqual(1.03)
        const next = limbs(index + 1)[at]
        if (!next) continue
        expect(Math.hypot(next.at.x - limb.at.x, next.at.y - limb.at.y)).toBeLessThan(8)
        // Under a third of its length a limb points at the viewer, and its angle means little.
        if (Math.min(limb.stretch, next.stretch) < 0.35) continue
        const turned = Math.abs(((next.turn - limb.turn + 540) % 360) - 180)
        expect(turned).toBeLessThan(20)
      }
    }
  })

  it('is light enough to keep on a phone', () => {
    expect(drawing.length).toBeLessThan(32_000)
  })
})
