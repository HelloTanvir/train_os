import 'server-only'
import type { Prisma } from '@/generated/prisma/client'
import { DEFAULT_MUSCLE_BUDGETS, type MuscleBudget } from '@/lib/program/budget'
import type { CatalogueExercise, SwapCandidate } from '@/lib/program/catalogue'
import { PAINFUL_LIFT_WEEKS } from '@/lib/program/autoregulation'
import { previousBlockOf, type PreviousBlock } from '@/lib/program/compose'
import type { Constraints } from '@/lib/program/constraints'
import { constraintsSchema } from '@/lib/program/constraints'
import { BUDGETED_MUSCLES, type BudgetedMuscle } from '@/lib/validation/domain'
import { parseProgramReport, type ProgramReport } from '@/lib/validation/program-report'
import { db } from './client'
import { getAvoidedIds } from './lift-preferences'

const WEEK_MS = 7 * 24 * 60 * 60 * 1000

const PROGRAMMABLE = {
  status: 'PUBLISHED',
  isProgrammable: true,
  movementPattern: { not: null },
} as const

export const CATALOGUE_SELECT = {
  id: true,
  slug: true,
  name: true,
  movementPattern: true,
  primaryMuscle: true,
  secondaryMuscles: true,
  equipment: true,
  fatigueCost: true,
  isUnilateral: true,
  isStretchBiased: true,
  source: true,
  defaultRepLow: true,
  defaultRepHigh: true,
} as const

export const JOINT_LOAD_SELECT = {
  kneeLoad: true,
  hipLoad: true,
  lowerBackLoad: true,
  shoulderLoad: true,
  elbowLoad: true,
  wristLoad: true,
} as const

/**
 * Everything the engine may select from: published, programmable, and nothing else.
 *
 * A draft never reaches generation, which is what makes the admin panel's publish toggle
 * meaningful rather than cosmetic.
 */
export async function getProgrammableCatalogue(): Promise<CatalogueExercise[]> {
  const rows = await db().exercise.findMany({
    where: PROGRAMMABLE,
    orderBy: [{ source: 'asc' }, { slug: 'asc' }],
    select: CATALOGUE_SELECT,
  })

  return rows.flatMap((row) =>
    row.movementPattern ? [{ ...row, movementPattern: row.movementPattern }] : [],
  )
}

/** The same exercises, with what a joint-pain swap needs to choose between them. */
export async function getSwapCandidates(): Promise<SwapCandidate[]> {
  const rows = await db().exercise.findMany({
    where: PROGRAMMABLE,
    select: {
      ...CATALOGUE_SELECT,
      ...JOINT_LOAD_SELECT,
    },
  })

  return rows.flatMap((row) =>
    row.movementPattern ? [{ ...row, movementPattern: row.movementPattern }] : [],
  )
}

/** Budgets as the admin has them, falling back to the engine's defaults for any missing row. */
export async function getMuscleBudgets(): Promise<Record<BudgetedMuscle, MuscleBudget>> {
  const rows = await db().muscleGroup.findMany()
  const budgets = { ...DEFAULT_MUSCLE_BUDGETS }

  for (const row of rows) {
    if (!BUDGETED_MUSCLES.includes(row.muscle as BudgetedMuscle)) continue
    budgets[row.muscle as BudgetedMuscle] = {
      floor: row.weeklySetFloor,
      target: row.weeklySetTarget,
      ceiling: row.weeklySetCeiling,
    }
  }

  return budgets
}

export interface StoredSlot {
  id: string
  order: number
  role: 'ANCHOR' | 'SECONDARY' | 'ISOLATION'
  targetSets: number
  repRangeLow: number
  repRangeHigh: number
  restSeconds: number
  supersetGroup: string | null
  hasDropSet: boolean
  exercise: CatalogueExercise
}

export interface StoredDay {
  id: string
  dayIndex: number
  name: string
  slots: StoredSlot[]
}

export interface StoredProgram {
  id: string
  /** The first program in this block's lineage. Equal to `id` when this is the first. */
  rootProgramId: string
  name: string
  split: string
  weeks: number
  /** The earliest week on offer, not the week the user is in. For that, use `trainingWeek`. */
  currentWeek: number
  createdAt: Date
  constraints: Constraints
  /** Null for a block written before reports were stored, or by a build with a different shape. */
  report: ProgramReport | null
  days: StoredDay[]
}

const PROGRAM_INCLUDE = {
  days: {
    orderBy: { dayIndex: 'asc' },
    include: {
      slots: {
        orderBy: { order: 'asc' },
        include: {
          exercise: { select: CATALOGUE_SELECT },
        },
      },
    },
  },
} as const

export async function getActiveProgram(userId: string): Promise<StoredProgram | null> {
  const [row, excludedExerciseIds] = await Promise.all([
    db().program.findFirst({ where: { userId, status: 'ACTIVE' }, include: PROGRAM_INCLUDE }),
    getAvoidedIds(userId),
  ])

  if (!row) return null

  return {
    id: row.id,
    rootProgramId: row.rootProgramId ?? row.id,
    name: row.name,
    split: row.split,
    weeks: row.weeks,
    currentWeek: row.currentWeek,
    createdAt: row.createdAt,
    // The stored snapshot is application-written JSON, but it is still JSON in a column and
    // an older program may predate a schema change, so it is parsed rather than cast.
    // The lifts to leave out are the exception: every use of them here is for the next choice, so
    // they are what the user says now and not what they said when the block was built.
    constraints: { ...constraintsSchema.parse(row.generatedFromConfig), excludedExerciseIds },
    report: parseProgramReport(row.generationReport),
    days: row.days.map((day) => ({
      id: day.id,
      dayIndex: day.dayIndex,
      name: day.name,
      slots: day.slots.flatMap((slot) =>
        slot.exercise.movementPattern
          ? [
              {
                id: slot.id,
                order: slot.order,
                role: slot.role,
                targetSets: slot.targetSets,
                repRangeLow: slot.repRangeLow,
                repRangeHigh: slot.repRangeHigh,
                restSeconds: slot.restSeconds,
                supersetGroup: slot.supersetGroup,
                hasDropSet: slot.hasDropSet,
                exercise: { ...slot.exercise, movementPattern: slot.exercise.movementPattern },
              },
            ]
          : [],
      ),
    })),
  }
}

/**
 * When the user built this block. A swap in the middle of one writes a new program with a date of
 * its own, so that is read from the first version.
 */
export async function getBlockBuiltAt(program: StoredProgram): Promise<Date> {
  if (program.rootProgramId === program.id) return program.createdAt
  const root = await db().program.findUniqueOrThrow({
    where: { id: program.rootProgramId },
    select: { createdAt: true },
  })
  return root.createdAt
}

/** The library, and the part of it a plan may be changed to: nothing that hurt or is unwanted. */
export async function getLiftChoices(userId: string, program: StoredProgram) {
  const [catalogue, { painfulIds }] = await Promise.all([
    getProgrammableCatalogue(),
    getPreviousBlock(userId, program),
  ])
  const unwanted = new Set([...painfulIds, ...program.constraints.excludedExerciseIds])
  return { catalogue, candidates: catalogue.filter(({ id }) => !unwanted.has(id)) }
}

/**
 * The active block as the next one needs to see it. The rebuild preview and the save both read
 * it from here, so they rotate away from the same thing.
 *
 * Lifts the user named as painful are remembered for `PAINFUL_LIFT_WEEKS`, or until they clear
 * them. One swapped because they were not sure which hurt is remembered for this block only,
 * since it was a guess.
 */
export async function getPreviousBlock(
  userId: string,
  program: StoredProgram,
): Promise<PreviousBlock> {
  const block = previousBlockOf(program.days)
  const [named, replaced] = await Promise.all([
    getNamedPainfulLifts(userId),
    getReplacedAnchors(userId, program.rootProgramId, block.anchorIds),
  ])
  return { ...block, painfulIds: [...new Set([...named, ...replaced])] }
}

/**
 * Anchors from earlier in the lineage that no longer are one. Only joint pain and the user asking
 * never to be given a lift replace an anchor inside a block, so any the block was not told to leave
 * out hurt or was suspected of it.
 *
 * One the user cleared after it was replaced is left out: they have said it is fine since.
 */
async function getReplacedAnchors(
  userId: string,
  rootProgramId: string,
  anchorIds: readonly string[],
): Promise<string[]> {
  const lineage = { userId, OR: [{ id: rootProgramId }, { rootProgramId }] }
  const versions = await db().program.findMany({
    where: lineage,
    select: { generatedFromConfig: true, generationReport: true },
  })
  const unwantedIds = versions.flatMap((version) => [
    ...constraintsSchema.parse(version.generatedFromConfig).excludedExerciseIds,
    ...(parseProgramReport(version.generationReport)?.swappedOut ?? []),
  ])
  const slots = await db().programSlot.findMany({
    where: {
      role: 'ANCHOR',
      exerciseId: { notIn: [...anchorIds, ...unwantedIds] },
      programDay: { program: lineage },
    },
    select: {
      exerciseId: true,
      programDay: { select: { program: { select: { archivedAt: true } } } },
    },
  })
  const cleared = await db().painfulLift.findMany({
    where: {
      exerciseId: { in: slots.map((slot) => slot.exerciseId) },
      sessionFeedback: { session: { userId } },
      clearedAt: { not: null },
    },
    select: { exerciseId: true, clearedAt: true },
  })

  const stillOut = slots.filter(({ exerciseId, programDay }) => {
    const replacedAt = programDay.program.archivedAt
    return !cleared.some(
      (report) =>
        report.exerciseId === exerciseId &&
        report.clearedAt &&
        replacedAt &&
        report.clearedAt >= replacedAt,
    )
  })
  return [...new Set(stillOut.map((slot) => slot.exerciseId))]
}

/** Reports that still keep a lift out: recent enough, and not cleared. */
function rememberedPain(userId: string): Prisma.PainfulLiftWhereInput {
  const since = new Date(Date.now() - PAINFUL_LIFT_WEEKS * WEEK_MS)
  return { clearedAt: null, sessionFeedback: { session: { userId, endedAt: { gte: since } } } }
}

/** Lifts the user said hurt in the last `PAINFUL_LIFT_WEEKS` and has not cleared since. */
export async function getNamedPainfulLifts(userId: string): Promise<string[]> {
  const rows = await db().painfulLift.findMany({
    where: rememberedPain(userId),
    distinct: ['exerciseId'],
    select: { exerciseId: true },
  })
  return rows.map((row) => row.exerciseId)
}

export interface RememberedLift {
  id: string
  name: string
  hurtAt: Date
  avoidedUntil: Date
}

/** The same lifts, latest first, with the dates Settings shows beside them. */
export async function getRememberedLifts(userId: string): Promise<RememberedLift[]> {
  const rows = await db().painfulLift.findMany({
    where: rememberedPain(userId),
    orderBy: [{ sessionFeedback: { session: { endedAt: 'desc' } } }, { exercise: { name: 'asc' } }],
    select: {
      exercise: { select: { id: true, name: true } },
      sessionFeedback: { select: { session: { select: { endedAt: true } } } },
    },
  })

  const lifts = new Map<string, RememberedLift>()
  for (const { exercise, sessionFeedback } of rows) {
    const hurtAt = sessionFeedback.session.endedAt
    if (!hurtAt || lifts.has(exercise.id)) continue
    const avoidedUntil = new Date(hurtAt.getTime() + PAINFUL_LIFT_WEEKS * WEEK_MS)
    lifts.set(exercise.id, { ...exercise, hurtAt, avoidedUntil })
  }
  return [...lifts.values()]
}

/** Lets new plans and swaps use the lift again. Reporting it again later starts a new memory. */
export async function clearPainfulLift(userId: string, exerciseId: string): Promise<void> {
  await db().painfulLift.updateMany({
    where: { exerciseId, clearedAt: null, sessionFeedback: { session: { userId } } },
    data: { clearedAt: new Date() },
  })
}

/**
 * Freezes a generated block into rows, archiving whatever came before it.
 *
 * One transaction, because the partial unique index allows exactly one active program per
 * user: archiving and inserting have to be the same operation or a crash between them
 * leaves the user with no program at all, or the insert fails and leaves the old one active
 * with a half-written replacement beside it.
 */
