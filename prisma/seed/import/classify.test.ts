import { describe, expect, it } from 'vitest'
import type { Equipment, MovementPattern, Muscle } from '@/lib/validation/domain'
import { classifyMovementPattern, isProgrammable, refinePrimaryMuscle } from './classify'

const classify = (
  name: string,
  primaryMuscles: Muscle[],
  overrides: {
    category?: string
    mechanic?: 'isolation' | 'compound' | null
    equipment?: Equipment
  } = {},
) =>
  classifyMovementPattern({
    name,
    category: overrides.category ?? 'strength',
    mechanic: overrides.mechanic ?? 'compound',
    equipment: overrides.equipment ?? 'BARBELL',
    primaryMuscles,
  })

describe('movement pattern classification', () => {
  it.each<[string, Muscle[], MovementPattern]>([
    ['Barbell Bench Press - Medium Grip', ['CHEST'], 'HORIZONTAL_PRESS'],
    ['Barbell Incline Bench Press - Medium Grip', ['CHEST'], 'INCLINE_PRESS'],
    ['Standing Military Press', ['FRONT_DELT'], 'VERTICAL_PRESS'],
    ['Bent Over Barbell Row', ['BACK'], 'HORIZONTAL_PULL'],
    ['Wide-Grip Lat Pulldown', ['BACK'], 'VERTICAL_PULL'],
    ['Barbell Squat', ['QUADS'], 'SQUAT'],
    ['Barbell Deadlift', ['HAMSTRINGS'], 'HINGE'],
    ['Dumbbell Lunges', ['QUADS'], 'LUNGE'],
    ['Leg Extensions', ['QUADS'], 'KNEE_EXTENSION'],
    ['Lying Leg Curls', ['HAMSTRINGS'], 'KNEE_FLEXION'],
    ['Standing Calf Raises', ['CALVES'], 'CALF'],
    ['Side Lateral Raise', ['FRONT_DELT'], 'LATERAL_RAISE'],
    ['Face Pull', ['FRONT_DELT'], 'REAR_DELT'],
    ['Triceps Pushdown', ['TRICEPS'], 'TRICEPS_PRESS'],
    ['Standing Overhead Barbell Triceps Extension', ['TRICEPS'], 'TRICEPS_STRETCH'],
    ['Barbell Curl', ['BICEPS'], 'CURL'],
    ['Preacher Curl', ['BICEPS'], 'CURL_STRETCH'],
    ['Crunches', ['ABS'], 'ABS'],
  ])('files %s correctly', (name, muscles, expected) => {
    expect(classify(name, muscles)).toBe(expected)
  })

  it('files a split squat as a lunge, not a squat', () => {
    expect(classify('Bulgarian Split Squat', ['QUADS'])).toBe('LUNGE')
  })

  it('files a face pull as rear delt work, not as a row', () => {
    expect(classify('Cable Face Pull', ['BACK'])).toBe('REAR_DELT')
  })

  it('files a hip thrust as a hinge', () => {
    expect(classify('Barbell Hip Thrust', ['GLUTES'])).toBe('HINGE')
  })

  it('leaves a shrug unclassified — no template has a slot for it', () => {
    expect(classify('Barbell Shrug', ['TRAPS'])).toBeNull()
  })

  it('leaves a wrist curl unclassified rather than calling it a biceps curl', () => {
    expect(classify('Cable Wrist Curl', ['BICEPS'])).toBeNull()
  })

  it('refuses to call a plank an abs slot', () => {
    expect(classify('Plank', ['ABS'])).toBeNull()
    expect(classify('Pallof Press', ['ABS'])).toBeNull()
    expect(classify('Russian Twist', ['ABS'])).toBeNull()
  })

  it('leaves mobility work unclassified', () => {
    expect(classify('Ankle Circles', ['CALVES'], { category: 'stretching' })).toBeNull()
    expect(classify('90/90 Hamstring', ['HAMSTRINGS'], { category: 'stretching' })).toBeNull()
  })
})

describe('refinePrimaryMuscle', () => {
  it('fixes the delt head the source dataset cannot express', () => {
    expect(refinePrimaryMuscle('FRONT_DELT', 'LATERAL_RAISE')).toBe('SIDE_DELT')
    expect(refinePrimaryMuscle('FRONT_DELT', 'REAR_DELT')).toBe('REAR_DELT')
  })

  it('leaves the labelling of every other pattern alone', () => {
    expect(refinePrimaryMuscle('CHEST', 'HORIZONTAL_PRESS')).toBe('CHEST')
  })
})

describe('isProgrammable', () => {
  const input = (overrides: Partial<Parameters<typeof isProgrammable>[0]> = {}) => ({
    name: 'Barbell Bench Press',
    category: 'strength',
    mechanic: 'compound' as const,
    equipment: 'BARBELL' as Equipment,
    primaryMuscles: ['CHEST'] as Muscle[],
    ...overrides,
  })

  it('accepts an ordinary barbell compound', () => {
    expect(isProgrammable(input(), 'HORIZONTAL_PRESS')).toBe(true)
  })

  it('refuses anything with no movement pattern', () => {
    expect(isProgrammable(input(), null)).toBe(false)
  })

  it('refuses equipment the engine cannot build around', () => {
    expect(isProgrammable(input({ equipment: 'KETTLEBELL' }), 'HORIZONTAL_PRESS')).toBe(false)
    expect(isProgrammable(input({ equipment: 'BAND' }), 'HORIZONTAL_PRESS')).toBe(false)
  })

  it('refuses stretching and cardio', () => {
    expect(isProgrammable(input({ category: 'stretching' }), 'HINGE')).toBe(false)
    expect(isProgrammable(input({ category: 'cardio' }), 'HINGE')).toBe(false)
  })

  it('refuses the technical and explosive categories', () => {
    expect(isProgrammable(input({ category: 'olympic weightlifting' }), 'HINGE')).toBe(false)
    expect(isProgrammable(input({ category: 'plyometrics' }), 'SQUAT')).toBe(false)
    expect(isProgrammable(input({ category: 'strongman' }), 'HINGE')).toBe(false)
  })

  it('keeps powerlifting, which is just the main lifts', () => {
    expect(isProgrammable(input({ category: 'powerlifting' }), 'HORIZONTAL_PRESS')).toBe(true)
  })

  it('refuses movements a program should not pick unprompted', () => {
    expect(isProgrammable(input({ name: 'Bosu Ball Squat' }), 'SQUAT')).toBe(false)
    expect(isProgrammable(input({ name: 'Bench Press - With Bands' }), 'HORIZONTAL_PRESS')).toBe(
      false,
    )
    expect(isProgrammable(input({ name: 'Smith Machine Bench Press' }), 'HORIZONTAL_PRESS')).toBe(
      false,
    )
    expect(isProgrammable(input({ name: 'Behind The Neck Press' }), 'VERTICAL_PRESS')).toBe(false)
  })
})
