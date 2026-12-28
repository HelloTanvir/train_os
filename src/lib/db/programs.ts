import 'server-only'
import { DEFAULT_MUSCLE_BUDGETS, type MuscleBudget } from '@/lib/program/budget'
import type { CatalogueExercise, SwapCandidate } from '@/lib/program/catalogue'
import { PAINFUL_LIFT_WEEKS } from '@/lib/program/autoregulation'
import { previousBlockOf, type PreviousBlock } from '@/lib/program/compose'
import type { Constraints } from '@/lib/program/constraints'
import { constraintsSchema } from '@/lib/program/constraints'
import { BUDGETED_MUSCLES, type BudgetedMuscle } from '@/lib/validation/domain'
import { parseProgramReport, type ProgramReport } from '@/lib/validation/program-report'
import { db } from './client'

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
  const row = await db().program.findFirst({
    where: { userId, status: 'ACTIVE' },
    include: PROGRAM_INCLUDE,
  })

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
    constraints: constraintsSchema.parse(row.generatedFromConfig),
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
                exercise: { ...slot.exercise, movementPattern: slot.exercise.movementPattern },
              },
            ]
          : [],
      ),
    })),
  }
}

/**
 * The active block as the next one needs to see it. The rebuild preview and the save both read
 * it from here, so they rotate away from the same thing.
 *
 * Lifts the user named as painful are remembered for `PAINFUL_LIFT_WEEKS`. One swapped because
 * they were not sure which hurt is remembered for this block only, since it was a guess. Joint
 * pain is the only change that replaces an anchor inside a block, so an anchor from earlier in
 * the lineage that is no longer one is such a lift.
 */
export async function getPreviousBlock(
  userId: string,
  program: StoredProgram,
): Promise<PreviousBlock> {
  const block = previousBlockOf(program.days)
  const replaced = db().programSlot.findMany({
    where: {
      role: 'ANCHOR',
      exerciseId: { notIn: [...block.anchorIds] },
      programDay: {
        program: {
          userId,
          OR: [{ id: program.rootProgramId }, { rootProgramId: program.rootProgramId }],
        },
      },
    },
    distinct: ['exerciseId'],
    select: { exerciseId: true },
  })

  const [named, guessed] = await Promise.all([getNamedPainfulLifts(userId), replaced])
  return {
    ...block,
    painfulIds: [...new Set([...named, ...guessed.map((entry) => entry.exerciseId)])],
  }
}

/** Lifts the user said hurt in the last `PAINFUL_LIFT_WEEKS`. */
export async function getNamedPainfulLifts(userId: string): Promise<string[]> {
  const since = new Date(Date.now() - PAINFUL_LIFT_WEEKS * WEEK_MS)
  const rows = await db().painfulLift.findMany({
    where: { sessionFeedback: { session: { userId, endedAt: { gte: since } } } },
    distinct: ['exerciseId'],
    select: { exerciseId: true },
  })
  return rows.map((row) => row.exerciseId)
}

/**
 * Freezes a generated block into rows, archiving whatever came before it.
 *
 * One transaction, because the partial unique index allows exactly one active program per
 * user: archiving and inserting have to be the same operation or a crash between them
 * leaves the user with no program at all, or the insert fails and leaves the old one active
 * with a half-written replacement beside it.
 */
