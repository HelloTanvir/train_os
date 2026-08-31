import type { Equipment, Muscle } from '@/lib/validation/domain'

/**
 * free-exercise-db's equipment vocabulary mapped onto ours.
 *
 * An EZ curl bar is a barbell for every purpose the engine has. Everything the engine
 * cannot program around — balls, foam rollers, unspecified kit — lands in OTHER, which
 * keeps it browsable and keeps it out of generation.
 */
const EQUIPMENT: Record<string, Equipment> = {
  barbell: 'BARBELL',
  'e-z curl bar': 'BARBELL',
  dumbbell: 'DUMBBELL',
  machine: 'MACHINE',
  cable: 'CABLE',
  'body only': 'BODYWEIGHT',
  kettlebells: 'KETTLEBELL',
  bands: 'BAND',
  'medicine ball': 'OTHER',
  'exercise ball': 'OTHER',
  'foam roll': 'OTHER',
  other: 'OTHER',
}

export function normaliseEquipment(value: string | null): Equipment {
  if (!value) return 'OTHER'
  return EQUIPMENT[value.toLowerCase()] ?? 'OTHER'
}

/**
 * Their muscle vocabulary mapped onto ours.
 *
 * Two mismatches matter. They have no delt heads — everything is "shoulders" — so the
 * classifier refines that from the movement pattern afterwards, and this map only supplies
 * the default. And their "lats" and "middle back" are one muscle to us, which means the
 * mapped list has to be deduplicated or a row would count its back volume twice.
 */
const MUSCLES: Record<string, Muscle> = {
  abdominals: 'ABS',
  abductors: 'ABDUCTORS',
  adductors: 'ADDUCTORS',
  biceps: 'BICEPS',
  calves: 'CALVES',
  chest: 'CHEST',
  forearms: 'FOREARMS',
  glutes: 'GLUTES',
  hamstrings: 'HAMSTRINGS',
  lats: 'BACK',
  'lower back': 'LOWER_BACK',
  'middle back': 'BACK',
  neck: 'NECK',
  quadriceps: 'QUADS',
  shoulders: 'FRONT_DELT',
  traps: 'TRAPS',
  triceps: 'TRICEPS',
}

export function normaliseMuscle(value: string): Muscle | null {
  return MUSCLES[value.toLowerCase()] ?? null
}

export function normaliseMuscles(values: readonly string[]): Muscle[] {
  const mapped = values.map(normaliseMuscle).filter((muscle): muscle is Muscle => muscle !== null)
  return [...new Set(mapped)]
}

/**
 * The key duplicates collide on: the name reduced to bare words, plus the equipment.
 *
 * Equipment is part of the key because a barbell row and a dumbbell row are genuinely
 * different exercises with different loading and different progression, and collapsing them
 * would lose one. Only entries that are the same lift on the same kit collapse.
 */
export function normaliseName(name: string): string {
  return name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ')
}

export function dedupeKey(name: string, equipment: Equipment): string {
  return `${normaliseName(name)}::${equipment}`
}

export function slugify(name: string): string {
  return normaliseName(name).replaceAll(' ', '-')
}
