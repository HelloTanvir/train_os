import 'server-only'
import type { Prisma } from '@/generated/prisma/client'
import { exerciseGuideContentSchema, type ExerciseGuideContent } from '@/lib/validation/guide'
import { LIBRARY_PAGE_SIZE, type LibrarySearch } from '@/lib/validation/library'
import type { Equipment, GuideDepth, MovementPattern, Muscle } from '@/lib/validation/domain'
import { db } from './client'

export interface LibraryRow {
  id: string
  slug: string
  name: string
  primaryMuscle: Muscle
  equipment: Equipment
  movementPattern: MovementPattern | null
  hasFullGuide: boolean
}

export interface LibraryPage {
  rows: LibraryRow[]
  total: number
  page: number
  pageCount: number
}

/**
 * Published exercises only, filtered and paged in Postgres.
 *
 * Nine hundred rows is small for a database and far too many for a phone to hold, filter and
 * render, which is why §9 rules out client-side filtering of the whole table. The count and
 * the page come back in one round trip.
 */
export async function listLibrary(search: LibrarySearch): Promise<LibraryPage> {
  const where: Prisma.ExerciseWhereInput = {
    status: 'PUBLISHED',
    ...(search.q ? { name: { contains: search.q, mode: 'insensitive' } } : {}),
    ...(search.muscle
      ? { OR: [{ primaryMuscle: search.muscle }, { secondaryMuscles: { has: search.muscle } }] }
      : {}),
    ...(search.equipment ? { equipment: search.equipment } : {}),
    ...(search.pattern ? { movementPattern: search.pattern } : {}),
  }

  const [total, rows] = await Promise.all([
    db().exercise.count({ where }),
    db().exercise.findMany({
      where,
      orderBy: [{ name: 'asc' }],
      skip: (search.page - 1) * LIBRARY_PAGE_SIZE,
      take: LIBRARY_PAGE_SIZE,
      select: {
        id: true,
        slug: true,
        name: true,
        primaryMuscle: true,
        equipment: true,
        movementPattern: true,
        guide: { select: { depth: true } },
      },
    }),
  ])

  return {
    rows: rows.map(({ guide, ...row }) => ({ ...row, hasFullGuide: guide?.depth === 'FULL' })),
    total,
    page: search.page,
    pageCount: Math.max(1, Math.ceil(total / LIBRARY_PAGE_SIZE)),
  }
}

export interface ExerciseDetail {
  id: string
  slug: string
  name: string
  primaryMuscle: Muscle
  secondaryMuscles: Muscle[]
  equipment: Equipment
  movementPattern: MovementPattern | null
  isUnilateral: boolean
  guide: { depth: GuideDepth; content: ExerciseGuideContent } | null
  media: { id: string; url: string; kind: string; angle: string | null }[]
}

export async function findExerciseDetail(slug: string): Promise<ExerciseDetail | null> {
  const row = await db().exercise.findFirst({
    where: { slug, status: 'PUBLISHED' },
    select: {
      id: true,
      slug: true,
      name: true,
      primaryMuscle: true,
      secondaryMuscles: true,
      equipment: true,
      movementPattern: true,
      isUnilateral: true,
      guide: { select: { depth: true, steps: true, cues: true, commonMistakes: true } },
      media: {
        orderBy: { order: 'asc' },
        select: { id: true, storagePath: true, kind: true, angle: true },
      },
    },
  })

  if (!row) return null
  const { guide, media, ...exercise } = row

  return {
    ...exercise,
    guide: guide
      ? {
          depth: guide.depth,
          content: exerciseGuideContentSchema.parse({
            steps: guide.steps,
            cues: guide.cues,
            commonMistakes: guide.commonMistakes,
          }),
        }
      : null,
    media: media.map((item) => ({
      id: item.id,
      url: item.storagePath,
      kind: item.kind,
      angle: item.angle,
    })),
  }
}
