import type { Equipment, ExerciseSource } from '@/lib/validation/domain'

export interface MatchableExercise {
  id: string
  slug: string
  name: string
  equipment: Equipment
  source: ExerciseSource
}

/**
 * Hevy names for our own lifts where the words differ, or where an imported exercise has the same
 * name as Hevy's and ours is the one programs use.
 */
const ALIASES = new Map(
  [
    ['Squat (Barbell)', 'barbell-back-squat'],
    ['Deadlift (Barbell)', 'conventional-deadlift'],
    ['Bench Press (Dumbbell)', 'dumbbell-bench-press'],
    ['Incline Bench Press (Barbell)', 'incline-barbell-press'],
    ['Incline Bench Press (Dumbbell)', 'incline-dumbbell-press'],
    ['Overhead Press (Barbell)', 'barbell-overhead-press'],
    ['Seated Overhead Press (Dumbbell)', 'seated-dumbbell-shoulder-press'],
    ['Seated Shoulder Press (Machine)', 'machine-shoulder-press'],
    ['Bent Over Row (Barbell)', 'barbell-row'],
    ['Dumbbell Row', 'single-arm-dumbbell-row'],
    ['Seated Cable Row - Bar Grip', 'seated-cable-row'],
    ['Seated Cable Row - V Grip (Cable)', 'seated-cable-row'],
    ['Lat Pulldown (Cable)', 'lat-pulldown'],
    ['Pull Up', 'weighted-pull-up'],
    ['Triceps Dip', 'weighted-dip'],
    ['Triceps Dip (Weighted)', 'weighted-dip'],
    ['Chest Dip', 'weighted-dip'],
    ['Chest Dip (Weighted)', 'weighted-dip'],
    ['Bicep Curl (Barbell)', 'barbell-curl'],
    ['Bicep Curl (Dumbbell)', 'dumbbell-biceps-curl'],
    ['Bicep Curl (Cable)', 'cable-biceps-curl'],
    ['Seated Incline Curl (Dumbbell)', 'incline-dumbbell-curl'],
    ['Face Pull', 'cable-face-pull'],
    ['Triceps Pushdown', 'cable-triceps-pushdown'],
    ['Triceps Rope Pushdown', 'cable-triceps-pushdown'],
    ['Overhead Triceps Extension (Cable)', 'overhead-cable-triceps-extension'],
    ['Skullcrusher (Barbell)', 'ez-bar-skullcrusher'],
    ['Rear Delt Reverse Fly (Machine)', 'reverse-pec-deck'],
    ['Back Extension (Hyperextension)', 'back-extension'],
    ['Nordic Hamstrings Curls', 'nordic-hamstring-curl'],
  ].map(([name, slug]) => [name!.toLowerCase(), slug!]),
)

/**
 * Finds each name's Ledger exercise, or leaves it out.
 *
 * Only names that say the same thing match: the same words in any order, the equipment counted
 * whether or not Ledger's name mentions it. A near miss is worse than none, because it would
 * suggest one lift's weight for another, so "Pull Up (Assisted)" is not a pull-up. Our own lifts
 * win over imported ones, and a name that still fits two is left for the user.
 */
export function matchLifts(
  names: readonly string[],
  exercises: readonly MatchableExercise[],
): Record<string, string> {
  const bySlug = new Map(exercises.map((exercise) => [exercise.slug, exercise]))
  const byName = new Map(exercises.map((exercise) => [exercise.name.toLowerCase(), exercise]))
  const byWords = new Map<string, MatchableExercise[]>()

  for (const exercise of exercises) {
    const withEquipment = `${exercise.name} ${exercise.equipment}`
    for (const key of new Set([wordsOf(exercise.name), wordsOf(withEquipment)])) {
      byWords.set(key, [...(byWords.get(key) ?? []), exercise])
    }
  }

  const matches: Record<string, string> = {}
  for (const name of names) {
    const candidates = byWords.get(wordsOf(name)) ?? []
    const curated = candidates.filter((exercise) => exercise.source !== 'IMPORTED')
    const pool = curated.length > 0 ? curated : candidates

    const match =
      bySlug.get(ALIASES.get(name.toLowerCase()) ?? '') ??
      byName.get(name.toLowerCase()) ??
      (pool.length === 1 ? pool[0] : undefined)
    if (match) matches[name] = match.id
  }
  return matches
}

/** The words of a name in a fixed order, less spelling differences: `Pull-Ups` is `pull up`. */
function wordsOf(name: string): string {
  const words = name
    .toLowerCase()
    .replaceAll(/\bflyes?\b/g, 'fly')
    .replaceAll(/\bpull-?ups?\b/g, 'pull up')
    .replaceAll(/\bchin-?ups?\b/g, 'chin up')
    .replaceAll(/\bone[- ](arm|leg)\b/g, 'single $1')
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
    // "Press" keeps its s, and "biceps" and "triceps" lose theirs like any plural.
    .map((word) => (word.endsWith('s') && !word.endsWith('ss') ? word.slice(0, -1) : word))
  return [...new Set(words)].sort().join(' ')
}
