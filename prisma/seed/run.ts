import { DEFAULT_MUSCLE_BUDGETS } from '@/lib/program/budget'
import { demonstrationUrl } from '@/lib/demonstrations'
import { BUDGETED_MUSCLES, type MediaKind } from '@/lib/validation/domain'
import { scriptDb } from '../../scripts/db'
import { jointLoadsFor } from './content/joint-load'
import { loadCoreExercises } from './content/load'
import type { ValidatedCoreExercise } from './content/schema'
import { importExercises, type ImportedExercise } from './import'
import {
  mayWriteRelation,
  readExistingExercises,
  seedMayWrite,
  withoutEditedFields,
  type ExistingExercise,
} from './upsert'

export interface SeedSummary {
  muscleGroups: number
  coreAuthored: number
  coreWritten: number
  importedRead: number
  importedWritten: number
  programmable: number
}

/**
 * Idempotent by construction: everything upserts by slug, and every write is filtered
 * through the provenance rules first, so running this against a live database refreshes
 * what nobody has touched and leaves an admin's edits exactly where they are.
 */
export async function runSeed(): Promise<SeedSummary> {
  const startedAt = Date.now()

  await seedMuscleGroups()

  const core = await loadCoreExercises()
  const existing = await readExistingExercises()

  const { exercises: imported, report } = importExercises(core)

  const coreWritten = await seedCore(core, existing)
  const importedWritten = await seedImported(imported, existing)

  console.log(`Muscle groups:      ${BUDGETED_MUSCLES.length}`)
  console.log(`Canonical library:  ${core.length} authored, ${coreWritten} written`)
  console.log(
    `Imported library:   ${report.imported} of ${report.read} read, ${importedWritten} written`,
  )
  console.log(`  superseded by the canonical set: ${report.supersededByCore.length}`)
  console.log(`  dropped as duplicates:           ${report.droppedAsDuplicate}`)
  console.log(`  dropped without a muscle:        ${report.droppedWithoutMuscle}`)
  console.log(
    `Programmable:       ${core.length + report.programmable} of ${core.length + report.imported}`,
  )
  console.log(`Done in ${Math.round((Date.now() - startedAt) / 1000)}s`)

  return {
    muscleGroups: BUDGETED_MUSCLES.length,
    coreAuthored: core.length,
    coreWritten,
    importedRead: report.read,
    importedWritten,
    programmable: core.length + report.programmable,
  }
}

export async function seedMuscleGroups(): Promise<void> {
  for (const muscle of BUDGETED_MUSCLES) {
    const budget = DEFAULT_MUSCLE_BUDGETS[muscle]
    const values = {
      weeklySetFloor: budget.floor,
      weeklySetTarget: budget.target,
      weeklySetCeiling: budget.ceiling,
    }
    await scriptDb.muscleGroup.upsert({
      where: { muscle },
      create: { muscle, ...values },
      update: values,
    })
  }
}

export async function seedCore(
  exercises: readonly ValidatedCoreExercise[],
  existing: ReadonlyMap<string, ExistingExercise>,
): Promise<number> {
  let written = 0

  for (const exercise of exercises) {
    const previous = existing.get(exercise.slug)
    if (!seedMayWrite(previous)) continue

    const fields = {
      name: exercise.name,
      movementPattern: exercise.movementPattern,
      primaryMuscle: exercise.primaryMuscle,
      secondaryMuscles: exercise.secondaryMuscles,
      equipment: exercise.equipment,
      fatigueCost: exercise.fatigueCost,
      ...jointLoadsFor(exercise.slug),
      isUnilateral: exercise.isUnilateral,
      isStretchBiased: exercise.isStretchBiased,
      defaultRepLow: exercise.defaultRepRange.low,
      defaultRepHigh: exercise.defaultRepRange.high,
      isProgrammable: true,
      status: 'PUBLISHED' as const,
    }

    const row = await scriptDb.exercise.upsert({
      where: { slug: exercise.slug },
      create: { slug: exercise.slug, source: 'CORE', importedAt: new Date(), ...fields },
      update: withoutEditedFields(fields, previous?.editedFields ?? []),
      select: { id: true },
    })

    if (mayWriteRelation(previous, 'guide')) {
      const guide = {
        depth: exercise.guide.depth,
        steps: exercise.guide.depth === 'FULL' ? exercise.guide.steps : [],
        cues: exercise.guide.cues,
        commonMistakes: exercise.guide.depth === 'FULL' ? exercise.guide.commonMistakes : [],
      }
      await scriptDb.exerciseGuide.upsert({
        where: { exerciseId: row.id },
        create: { exerciseId: row.id, ...guide },
        update: guide,
      })
    }

    const drawing = demonstrationUrl(exercise.slug)
    if (drawing && mayWriteRelation(previous, 'media')) {
      await seedMedia(row.id, [{ url: drawing, kind: 'LOOP' }])
    }

    written += 1
  }

  return written
}

export async function seedImported(
  exercises: readonly ImportedExercise[],
  existing: ReadonlyMap<string, ExistingExercise>,
): Promise<number> {
  let written = 0

  for (const exercise of exercises) {
    const previous = existing.get(exercise.slug)
    if (!seedMayWrite(previous)) continue

    const fields = {
      name: exercise.name,
      movementPattern: exercise.movementPattern,
      primaryMuscle: exercise.primaryMuscle,
      secondaryMuscles: exercise.secondaryMuscles,
      equipment: exercise.equipment,
      fatigueCost: exercise.fatigueCost,
      ...jointLoadsFor(exercise.slug),
      isUnilateral: exercise.isUnilateral,
      defaultRepLow: exercise.defaultRepLow,
      defaultRepHigh: exercise.defaultRepHigh,
      isProgrammable: exercise.isProgrammable,
      status: 'PUBLISHED' as const,
      sourceRef: exercise.sourceRef,
    }

    const row = await scriptDb.exercise.upsert({
      where: { slug: exercise.slug },
      create: { slug: exercise.slug, source: 'IMPORTED', importedAt: new Date(), ...fields },
      update: withoutEditedFields(fields, previous?.editedFields ?? []),
      select: { id: true },
    })

    // Tier 3: the source instructions, cleaned up. No hand-authored cues, and the detail
    // sheet renders only what exists rather than showing an empty "cues that matter" heading.
    if (mayWriteRelation(previous, 'guide') && exercise.instructions.length > 0) {
      const guide = {
        depth: 'IMPORTED' as const,
        steps: exercise.instructions,
        cues: [],
        commonMistakes: [],
      }
      await scriptDb.exerciseGuide.upsert({
        where: { exerciseId: row.id },
        create: { exerciseId: row.id, ...guide },
        update: guide,
      })
    }

    if (mayWriteRelation(previous, 'media')) {
      // Ledger's drawing goes first, because it moves and shows with no signal. The photos follow.
      const drawing = demonstrationUrl(exercise.slug)
      await seedMedia(row.id, [
        ...(drawing ? [{ url: drawing, kind: 'LOOP' as const }] : []),
        ...exercise.imageUrls.map((url) => ({ url, kind: 'IMAGE' as const })),
      ])
    }

    written += 1
  }

  return written
}

/**
 * Replaces an exercise's pictures as a set. An address may appear only once in the table, so moving
 * a photo along one row at a time can collide with the row it has not reached yet.
 */
async function seedMedia(
  exerciseId: string,
  media: readonly { url: string; kind: MediaKind }[],
): Promise<void> {
  const current = await scriptDb.exerciseMedia.findMany({
    where: { exerciseId },
    orderBy: { order: 'asc' },
  })
  const unchanged =
    current.length === media.length &&
    media.every(({ url, kind }, order) => {
      const row = current[order]
      return row?.order === order && row.storagePath === url && row.kind === kind
    })
  if (unchanged) return

  await scriptDb.$transaction([
    scriptDb.exerciseMedia.deleteMany({ where: { exerciseId } }),
    scriptDb.exerciseMedia.createMany({
      data: media.map(({ url, kind }, order) => ({ exerciseId, order, storagePath: url, kind })),
    }),
  ])
}
