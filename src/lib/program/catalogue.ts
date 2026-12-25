import type {
  Equipment,
  ExerciseSource,
  JointLoads,
  MovementPattern,
  Muscle,
} from '@/lib/validation/domain'

/**
 * What the engine needs to know about an exercise in order to choose it.
 *
 * Deliberately not the database row: lib/program is pure, so the caller maps rows onto this
 * and the engine never learns that a database exists. Only published, programmable
 * exercises belong in a catalogue.
 */
export interface CatalogueExercise {
  id: string
  slug: string
  name: string
  movementPattern: MovementPattern
  primaryMuscle: Muscle
  secondaryMuscles: readonly Muscle[]
  equipment: Equipment
  /** 1 cheap, 3 expensive. */
  fatigueCost: number
  isUnilateral: boolean
  isStretchBiased: boolean
}

/**
 * A catalogue entry as a joint-pain swap needs it. Kept apart from CatalogueExercise because
 * the whole catalogue is sent to the browser for the rebuild preview, which reads none of this.
 */
export interface SwapCandidate extends CatalogueExercise, JointLoads {
  defaultRepLow: number
  defaultRepHigh: number
  source: ExerciseSource
}
