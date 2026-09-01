import 'server-only'
import type { Prisma } from '@/generated/prisma/client'
import { exerciseGuideContentSchema, type ExerciseGuideContent } from '@/lib/validation/guide'
import {
  ADMIN_PAGE_SIZE,
  type AdminExerciseSearch,
  type ExerciseFormInput,
  type GuideFormInput,
} from '@/lib/validation/admin'
import type {
  Equipment,
  ExerciseStatus,
  GuideDepth,
  MovementPattern,
  Muscle,
} from '@/lib/validation/domain'
import { db } from './client'

export interface AdminExerciseRow {
  id: string
  slug: string
  name: string
  primaryMuscle: Muscle
  equipment: Equipment
  movementPattern: MovementPattern | null
  status: ExerciseStatus
  isProgrammable: boolean
  guideDepth: GuideDepth | null
  mediaCount: number
  /** How many program slots reference it — the engine's own vote on what matters. */
  timesProgrammed: number
}

function whereFrom(search: AdminExerciseSearch): Prisma.ExerciseWhereInput {
  return {
    ...(search.q ? { name: { contains: search.q, mode: 'insensitive' } } : {}),
    ...(search.muscle ? { primaryMuscle: search.muscle } : {}),
    ...(search.equipment ? { equipment: search.equipment } : {}),
    ...(search.pattern ? { movementPattern: search.pattern } : {}),
    ...(search.status ? { status: search.status } : {}),
    ...(search.programmable ? { isProgrammable: search.programmable === 'yes' } : {}),
    ...(search.depth ? { guide: { depth: search.depth } } : {}),
  }
}

export async function listAdminExercises(search: AdminExerciseSearch) {
  const where = whereFrom(search)

  const [total, rows] = await Promise.all([
    db().exercise.count({ where }),
    db().exercise.findMany({
      where,
      orderBy: [{ name: 'asc' }],
      skip: (search.page - 1) * ADMIN_PAGE_SIZE,
      take: ADMIN_PAGE_SIZE,
      select: {
        id: true,
        slug: true,
        name: true,
        primaryMuscle: true,
        equipment: true,
        movementPattern: true,
        status: true,
        isProgrammable: true,
        guide: { select: { depth: true } },
        _count: { select: { media: true } },
      },
    }),
  ])

  return {
    rows: rows.map((row) => ({
      ...row,
      guideDepth: row.guide?.depth ?? null,
      mediaCount: row._count.media,
      timesProgrammed: 0,
    })),
    total,
    page: search.page,
    pageCount: Math.max(1, Math.ceil(total / ADMIN_PAGE_SIZE)),
  }
}

/**
 * §9's content health: what the engine actually picks, missing the content that would make
 * it useful, worst first.
 *
 * Ranked by how often the exercise appears in a real program slot rather than
 * alphabetically, because a library of nine hundred exercises has an unbounded backlog and
 * the only useful question is which gap a user is most likely to hit.
 */
export async function getContentHealth(limit = 40): Promise<AdminExerciseRow[]> {
  const rows = await db().exercise.findMany({
    where: {
      isProgrammable: true,
      status: 'PUBLISHED',
      OR: [{ guide: null }, { guide: { depth: 'IMPORTED' } }, { media: { none: {} } }],
    },
    select: {
      id: true,
      slug: true,
      name: true,
      primaryMuscle: true,
      equipment: true,
      movementPattern: true,
      status: true,
      isProgrammable: true,
      guide: { select: { depth: true } },
      _count: { select: { media: true, programSlots: true } },
    },
  })

  return rows
    .map((row) => ({
      ...row,
      guideDepth: row.guide?.depth ?? null,
      mediaCount: row._count.media,
      timesProgrammed: row._count.programSlots,
    }))
    .sort((a, b) => b.timesProgrammed - a.timesProgrammed || a.name.localeCompare(b.name))
    .slice(0, limit)
}

export interface AdminExerciseDetail extends ExerciseFormInput {
  id: string
  source: 'CORE' | 'IMPORTED' | 'MANUAL'
  editedFields: string[]
  guide: { depth: GuideDepth; content: ExerciseGuideContent } | null
  media: { id: string; url: string; kind: string; angle: string | null; order: number }[]
}

export async function findAdminExercise(id: string): Promise<AdminExerciseDetail | null> {
  const row = await db().exercise.findUnique({
    where: { id },
    include: { guide: true, media: { orderBy: { order: 'asc' } } },
  })
  if (!row) return null

  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    movementPattern: row.movementPattern,
    primaryMuscle: row.primaryMuscle,
    secondaryMuscles: row.secondaryMuscles,
    equipment: row.equipment,
    fatigueCost: row.fatigueCost,
    isUnilateral: row.isUnilateral,
    isStretchBiased: row.isStretchBiased,
    defaultRepLow: row.defaultRepLow,
    defaultRepHigh: row.defaultRepHigh,
    isProgrammable: row.isProgrammable,
    status: row.status,
    source: row.source,
    editedFields: row.editedFields,
    guide: row.guide
      ? {
          depth: row.guide.depth,
          content: exerciseGuideContentSchema.parse({
            steps: row.guide.steps,
            cues: row.guide.cues,
            commonMistakes: row.guide.commonMistakes,
          }),
        }
      : null,
    media: row.media.map((item) => ({
      id: item.id,
      url: item.storagePath,
      kind: item.kind,
      angle: item.angle,
      order: item.order,
    })),
  }
}

/**
 * Records which fields an admin has changed, so the seed stops overwriting them.
 *
 * Only fields that actually differ are added. Marking everything touched on every save would
 * freeze the row against future seed improvements the first time anyone opened the form.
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
    select: { editedFields: true },
  })

  await db().exercise.update({
    where: { id },
    data: {
      ...data,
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

  await db().$transaction([
    db().exerciseGuide.upsert({
      where: { exerciseId },
      create: { exerciseId, ...content },
      update: content,
    }),
    // The seed must not put its own version back over this.
    db().exercise.update({
      where: { id: exerciseId },
      data: { editedFields: { push: 'guide' }, editedAt: new Date() },
    }),
  ])
}
