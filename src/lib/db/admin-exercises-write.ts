import 'server-only'
import { slugIsEditable, type ExerciseFormInput, type GuideFormInput } from '@/lib/validation/admin'
import { db } from './client'

/**
 * Records which fields an admin has changed, so the seed stops overwriting them.
 *
 * Only fields that actually differ are added. Marking everything touched on every save would
 * freeze the row against future seed improvements the first time anyone opened the form and
 * pressed save without changing anything.
 */
export function changedFields(before: ExerciseFormInput, after: ExerciseFormInput): string[] {
  const fields: string[] = []

  for (const key of Object.keys(after) as (keyof ExerciseFormInput)[]) {
    const previous = before[key]
    const next = after[key]
    const differs = Array.isArray(previous)
      ? JSON.stringify([...previous].sort()) !== JSON.stringify([...(next as string[])].sort())
      : previous !== next
    if (differs) fields.push(key)
  }

  return fields
}

export async function saveExercise(
  id: string | null,
  input: ExerciseFormInput,
  editorId: string,
  newlyEdited: readonly string[],
): Promise<string> {
  const data = {
    slug: input.slug,
    name: input.name,
    movementPattern: input.movementPattern,
    primaryMuscle: input.primaryMuscle,
    secondaryMuscles: input.secondaryMuscles,
    equipment: input.equipment,
    fatigueCost: input.fatigueCost,
    kneeLoad: input.kneeLoad,
    hipLoad: input.hipLoad,
    lowerBackLoad: input.lowerBackLoad,
    shoulderLoad: input.shoulderLoad,
    elbowLoad: input.elbowLoad,
    wristLoad: input.wristLoad,
    isUnilateral: input.isUnilateral,
    isStretchBiased: input.isStretchBiased,
    defaultRepLow: input.defaultRepLow,
    defaultRepHigh: input.defaultRepHigh,
    isProgrammable: input.isProgrammable,
    status: input.status,
  }

  if (!id) {
    const created = await db().exercise.create({
      data: { ...data, source: 'MANUAL', editedByUserId: editorId, editedAt: new Date() },
      select: { id: true },
    })
    return created.id
  }

  const existing = await db().exercise.findUniqueOrThrow({
    where: { id },
    select: { editedFields: true, source: true, slug: true },
  })

  await db().exercise.update({
    where: { id },
    data: {
      ...data,
      // The slug is the seed's upsert key. Renaming a seeded row makes the next run insert a
      // second copy beside it rather than update it, so the change is refused here as well as
      // hidden in the form.
      slug: slugIsEditable(existing.source) ? data.slug : existing.slug,
      editedFields: [...new Set([...existing.editedFields, ...newlyEdited])],
      editedByUserId: editorId,
      editedAt: new Date(),
    },
  })

  return id
}

export async function saveGuide(exerciseId: string, guide: GuideFormInput): Promise<void> {
  const content = {
    depth: guide.depth,
    steps: guide.steps,
    cues: guide.cues,
    commonMistakes: guide.commonMistakes,
  }

  const existing = await db().exercise.findUniqueOrThrow({
    where: { id: exerciseId },
    select: { editedFields: true },
  })

  await db().$transaction([
    db().exerciseGuide.upsert({
      where: { exerciseId },
      create: { exerciseId, ...content },
      update: content,
    }),
    // The seed must not put its own version back over this. Set rather than pushed, so
    // repeated saves do not grow the array without bound.
    db().exercise.update({
      where: { id: exerciseId },
      data: {
        editedFields: [...new Set([...existing.editedFields, 'guide'])],
        editedAt: new Date(),
      },
    }),
  ])
}
