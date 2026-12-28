import { describe, expect, it } from 'vitest'
import type { Equipment, ExerciseSource } from '@/lib/validation/domain'
import { matchLifts, type MatchableExercise } from './match'

const exercise = (
  slug: string,
  name: string,
  equipment: Equipment,
  source: ExerciseSource = 'CORE',
): MatchableExercise => ({ id: slug, slug, name, equipment, source })

const LIBRARY = [
  exercise('barbell-back-squat', 'Barbell back squat', 'BARBELL'),
  exercise('barbell-squat', 'Barbell Squat', 'BARBELL', 'IMPORTED'),
  exercise('barbell-bench-press', 'Barbell bench press', 'BARBELL'),
  exercise('leg-extension', 'Leg extension', 'MACHINE'),
  exercise('leg-extensions', 'Leg Extensions', 'MACHINE', 'IMPORTED'),
  exercise('romanian-deadlift', 'Romanian deadlift', 'BARBELL'),
  exercise('weighted-pull-up', 'Weighted pull-up', 'BODYWEIGHT'),
  exercise('hammer-curls', 'Hammer Curls', 'DUMBBELL', 'IMPORTED'),
  exercise('front-raise-a', 'Front Cable Raise', 'CABLE', 'IMPORTED'),
  exercise('front-raise-b', 'Cable Front Raises', 'CABLE', 'IMPORTED'),
]
const match = (name: string) => {
  const matches = matchLifts([name], LIBRARY)
  return Object.hasOwn(matches, name) ? matches[name] : undefined
}

describe('matching lifts by name', () => {
  it.each([
    ['Bench Press (Barbell)', 'barbell-bench-press'],
    ['Romanian Deadlift (Barbell)', 'romanian-deadlift'],
    ['Hammer Curl (Dumbbell)', 'hammer-curls'],
    ['Pull Up (Weighted)', 'weighted-pull-up'],
    ['Pull Up', 'weighted-pull-up'],
    // Another spelling of a lift Ledger names differently.
    ['Squat (Barbell)', 'barbell-back-squat'],
    // Our own lift over the imported one with the same words.
    ['Leg Extension (Machine)', 'leg-extension'],
    // Ledger's own names, which is what its export holds.
    ['Barbell Squat', 'barbell-squat'],
    ['Leg Extensions', 'leg-extensions'],
  ])('%s is %s', (name, slug) => {
    expect(match(name)).toBe(slug)
  })

  it.each([
    'Pull Up (Assisted)',
    'Romanian Deadlift (Dumbbell)',
    'Bench Press (Smith Machine)',
    'Front Raise (Cable)',
    'constructor',
    '懸垂',
  ])('leaves %s for the user', (name) => {
    expect(match(name)).toBeUndefined()
  })
})
