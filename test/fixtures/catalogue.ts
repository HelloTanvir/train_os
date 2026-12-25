import { jointLoadsFor } from '../../prisma/seed/content/joint-load'
import { loadCoreExercises } from '../../prisma/seed/content/load'
import type { SwapCandidate } from '@/lib/program/catalogue'
import type { SelectionOptions } from '@/lib/program/select'
import type { Equipment } from '@/lib/validation/domain'
import { PROGRAMMABLE_EQUIPMENT } from '@/lib/validation/domain'

/**
 * The engine's tests run against the real canonical library rather than a hand-made stub.
 *
 * A stub would let the engine pass while the actual content it has to work with fails —
 * which is the failure that matters, since the whole point of the canonical set is that the
 * engine's quality floor does not depend on a third-party dataset. Edge cases are produced
 * by narrowing this catalogue, not by inventing a different one.
 */
const CORE = (await loadCoreExercises()).map((exercise): SwapCandidate => ({
  id: exercise.slug,
  slug: exercise.slug,
  name: exercise.name,
  movementPattern: exercise.movementPattern,
  primaryMuscle: exercise.primaryMuscle,
  secondaryMuscles: exercise.secondaryMuscles,
  equipment: exercise.equipment,
  fatigueCost: exercise.fatigueCost,
  isUnilateral: exercise.isUnilateral,
  isStretchBiased: exercise.isStretchBiased,
  defaultRepLow: exercise.defaultRepRange.low,
  defaultRepHigh: exercise.defaultRepRange.high,
  source: 'CORE',
  ...jointLoadsFor(exercise.slug),
}))

export function fullCatalogue(): SwapCandidate[] {
  return CORE.map((exercise) => ({ ...exercise }))
}

export function catalogueWithout(equipment: readonly Equipment[]): SwapCandidate[] {
  const excluded = new Set(equipment)
  return fullCatalogue().filter((exercise) => !excluded.has(exercise.equipment))
}

export function selectionOptions(
  overrides: {
    equipment?: readonly Equipment[]
    excludedIds?: readonly string[]
    preferLowFatigue?: boolean
  } = {},
): SelectionOptions {
  return {
    availableEquipment: new Set(overrides.equipment ?? PROGRAMMABLE_EQUIPMENT),
    excludedIds: new Set(overrides.excludedIds ?? []),
    preferLowFatigue: overrides.preferLowFatigue ?? false,
  }
}
