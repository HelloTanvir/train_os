import type { Equipment, MovementPattern, Muscle } from '@/lib/validation/domain'
import {
  classifyMovementPattern,
  inferFatigueCost,
  inferRepRange,
  inferUnilateral,
  isProgrammable,
  refinePrimaryMuscle,
} from './classify'
import { dedupeKey, normaliseEquipment, normaliseMuscles, slugify } from './normalise'
import { loadSourceExercises, sourceImageUrl, type SourceExercise } from './source'

export interface ImportedExercise {
  slug: string
  name: string
  sourceRef: string
  movementPattern: MovementPattern | null
  primaryMuscle: Muscle
  secondaryMuscles: Muscle[]
  equipment: Equipment
  fatigueCost: 1 | 2 | 3
  isUnilateral: boolean
  defaultRepLow: number
  defaultRepHigh: number
  isProgrammable: boolean
  /** Cleaned-up source instructions. Tier 3 depth: no hand-authored cues. */
  instructions: string[]
  imageUrls: string[]
}

export interface ImportReport {
  read: number
  imported: number
  droppedAsDuplicate: number
  droppedWithoutMuscle: number
  programmable: number
  /** Slugs skipped because the canonical library already covers them. */
  supersededByCore: string[]
}

export interface CoreIdentity {
  slug: string
  name: string
  equipment: Equipment
}

/**
 * Turns the raw dataset into rows this application can hold.
 *
 * Nothing is imported raw. Vocabulary is mapped onto ours, the pattern is inferred, and the
 * programmable flag is set by rule — and an entry that cannot be given a primary muscle is
 * dropped outright, because a library row nobody can search by muscle is not browsable in
 * any useful sense.
 *
 * An imported exercise is dropped as already-covered when it matches a canonical one on
 * *either* normalised name plus equipment *or* slug. The slug match is the one that matters:
 * the slug is the upsert key, so an imported row sharing a canonical slug is not a duplicate
 * to be judged, it is literally the same row. Matching on name alone missed three —
 * 'Dumbbell Bench Press' slugs to the same thing as our 'Flat dumbbell press' — and each one
 * silently overwrote a hand-authored lift's name and metadata while leaving its full guide
 * attached to a row that no longer described it.
 */
export function importExercises(core: readonly CoreIdentity[]): {
  exercises: ImportedExercise[]
  report: ImportReport
} {
  const source = loadSourceExercises()
  const coreKeys = new Set(core.map((exercise) => dedupeKey(exercise.name, exercise.equipment)))
  const coreSlugs = new Set(core.map((exercise) => exercise.slug))

  const seen = new Set<string>()
  const seenSlugs = new Set<string>()
  const exercises: ImportedExercise[] = []
  const supersededByCore: string[] = []

  let droppedAsDuplicate = 0
  let droppedWithoutMuscle = 0

  for (const entry of source) {
    const equipment = normaliseEquipment(entry.equipment)
    const key = dedupeKey(entry.name, equipment)
    const slug = slugify(entry.name)

    if (coreKeys.has(key) || coreSlugs.has(slug)) {
      supersededByCore.push(entry.name)
      continue
    }
    if (seen.has(key) || seenSlugs.has(slug)) {
      droppedAsDuplicate += 1
      continue
    }

    const imported = mapExercise(entry, equipment)
    if (!imported) {
      droppedWithoutMuscle += 1
      continue
    }

    seen.add(key)
    seenSlugs.add(slug)
    exercises.push(imported)
  }

  return {
    exercises,
    report: {
      read: source.length,
      imported: exercises.length,
      droppedAsDuplicate,
      droppedWithoutMuscle,
      programmable: exercises.filter((exercise) => exercise.isProgrammable).length,
      supersededByCore,
    },
  }
}

function mapExercise(entry: SourceExercise, equipment: Equipment): ImportedExercise | null {
  const primaries = normaliseMuscles(entry.primaryMuscles)
  const classifierInput = {
    name: entry.name,
    category: entry.category,
    mechanic: entry.mechanic,
    equipment,
    primaryMuscles: primaries,
  }

  const pattern = classifyMovementPattern(classifierInput)
  const primaryMuscle = refinePrimaryMuscle(primaries[0], pattern, entry.name)
  if (!primaryMuscle) return null

  const secondaryMuscles = normaliseMuscles(entry.secondaryMuscles).filter(
    (muscle) => muscle !== primaryMuscle,
  )
  // A deadlift moved off the quads still works them, unlike a delt head that was mislabelled.
  if (pattern === 'HINGE' && primaries[0] === 'QUADS' && primaryMuscle !== 'QUADS') {
    secondaryMuscles.push('QUADS')
  }
  const repRange = inferRepRange(entry.mechanic)

  return {
    slug: slugify(entry.name),
    name: entry.name,
    sourceRef: entry.id ?? slugify(entry.name),
    movementPattern: pattern,
    primaryMuscle,
    secondaryMuscles,
    equipment,
    fatigueCost: inferFatigueCost(classifierInput),
    isUnilateral: inferUnilateral(entry.name),
    defaultRepLow: repRange.low,
    defaultRepHigh: repRange.high,
    isProgrammable: isProgrammable(
      { ...classifierInput, primaryMuscles: [primaryMuscle] },
      pattern,
    ),
    instructions: entry.instructions.map((line) => line.trim()).filter((line) => line.length > 0),
    imageUrls: entry.images.map(sourceImageUrl),
  }
}
