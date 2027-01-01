import 'server-only'
import type { BlockReviewInput, ReviewDay, ReviewVersion } from '@/lib/insights/block-review'
import type { CarriedSets } from '@/lib/program/carry'
import { constraintsSchema, type Constraints } from '@/lib/program/constraints'
import {
  progressExercise,
  weekPrescription,
  type ProgressionVerdict,
} from '@/lib/program/progression'
import { nextScheduledSession, scheduleFor } from '@/lib/program/schedule'
import { BUDGETED_MUSCLES, type BudgetedMuscle, type Unit } from '@/lib/validation/domain'
import { parseProgramReport } from '@/lib/validation/program-report'
import { db } from './client'
import { getGymWeights } from './gym'
import type { StoredProgram } from './programs'
import { getPreviousPerformance, getProgramProgress, programLineage } from './sessions'

const REVIEW_SELECT = {
  id: true,
  rootProgramId: true,
  name: true,
  weeks: true,
  status: true,
  currentWeek: true,
  createdAt: true,
  generatedFromConfig: true,
  generationReport: true,
  days: {
    orderBy: { dayIndex: 'asc' },
    select: {
      dayIndex: true,
      name: true,
      slots: {
        orderBy: { order: 'asc' },
        select: {
          id: true,
          order: true,
          role: true,
          targetSets: true,
          exercise: {
            select: { id: true, name: true, primaryMuscle: true, movementPattern: true },
          },
        },
      },
    },
  },
} as const

export interface StoredBlock {
  /** What the block is called now. A change to a block renames it. */
  name: string
  startedAt: Date
  review: BlockReviewInput
  constraints: Constraints | null
  /** Lifts the user named as painful during the block. */
  painfulLifts: { id: string; name: string }[]
  /** The block that replaced this one, as it was first built. */
  next: {
    rootProgramId: string
    days: ReviewDay[]
    constraints: Constraints | null
    carried: CarriedSets
  } | null
}

/** One block, whole lineage, with everything logged in it. Null unless it is this user's. */
export async function getBlock(userId: string, rootProgramId: string): Promise<StoredBlock | null> {
  const lineage = programLineage(userId, rootProgramId)
  const rows = await db().program.findMany({
    where: lineage,
    orderBy: { createdAt: 'asc' },
    select: REVIEW_SELECT,
  })

  const [first] = rows
  const latest = rows.at(-1)
  // A later version's own id finds one program and none of its history, so only a root will do.
  if (!first || !latest || first.rootProgramId !== null) return null

  const inBlock = { programDay: { program: lineage } }
  const [sessions, skipped, adjustments, painful, next] = await Promise.all([
    db().session.findMany({
      where: { userId, status: 'COMPLETED', ...inBlock },
      orderBy: { startedAt: 'asc' },
      select: {
        weekIndex: true,
        startedAt: true,
        programDay: { select: { dayIndex: true, programId: true } },
        setLogs: {
          where: { isWarmup: false, isDropSet: false },
          orderBy: { setNumber: 'asc' },
          select: {
            exerciseId: true,
            exercise: { select: { name: true } },
            programSlotId: true,
            weight: true,
            reps: true,
            rir: true,
          },
        },
      },
    }),
    db().skippedDay.findMany({
      where: inBlock,
      orderBy: [{ weekIndex: 'asc' }, { programDay: { dayIndex: 'asc' } }],
      select: { weekIndex: true, programDay: { select: { dayIndex: true } } },
    }),
    db().volumeAdjustment.findMany({
      where: inBlock,
      orderBy: { createdAt: 'asc' },
      select: {
        weekIndex: true,
        muscle: true,
        setDelta: true,
        reason: true,
        programDay: { select: { dayIndex: true } },
      },
    }),
    db().painfulLift.findMany({
      where: { sessionFeedback: { session: { userId, status: 'COMPLETED', ...inBlock } } },
      distinct: ['exerciseId'],
      select: { exercise: { select: { id: true, name: true } } },
    }),
    db().program.findFirst({
      where: { userId, rootProgramId: null, createdAt: { gt: first.createdAt } },
      orderBy: { createdAt: 'asc' },
      select: REVIEW_SELECT,
    }),
  ])

  return {
    name: latest.name,
    startedAt: first.createdAt,
    review: {
      weeks: latest.weeks,
      isActive: latest.status === 'ACTIVE',
      versions: rows.map((row): ReviewVersion => ({
        id: row.id,
        createdAt: row.createdAt,
        currentWeek: row.currentWeek,
        // Every change to a block puts its own account of itself first.
        note: parseProgramReport(row.generationReport)?.notes[0]?.text ?? null,
        days: row.days,
      })),
      sessions: sessions.map(({ programDay, setLogs, ...session }) => ({
        ...session,
        dayIndex: programDay.dayIndex,
        versionId: programDay.programId,
        sets: setLogs.map(({ exercise, ...set }) => ({ ...set, exerciseName: exercise.name })),
      })),
      skipped: skipped.map(({ programDay, weekIndex }) => ({
        dayIndex: programDay.dayIndex,
        weekIndex,
      })),
      adjustments: adjustments.flatMap(({ programDay, muscle, ...adjustment }) =>
        isBudgeted(muscle) ? [{ ...adjustment, muscle, dayIndex: programDay.dayIndex }] : [],
      ),
    },
    constraints: parseConstraints(latest.generatedFromConfig),
    painfulLifts: painful.map(({ exercise }) => exercise),
    next: next && {
      rootProgramId: next.id,
      days: next.days,
      constraints: parseConstraints(next.generatedFromConfig),
      carried: parseProgramReport(next.generationReport)?.carried ?? {},
    },
  }
}

export async function getLiftNames(exerciseIds: readonly string[]): Promise<string[]> {
  const rows = await db().exercise.findMany({
    where: { id: { in: [...exerciseIds] } },
    orderBy: { name: 'asc' },
    select: { name: true },
  })
  return rows.map(({ name }) => name)
}

export interface BlockSummary {
  rootProgramId: string
  name: string
  startedAt: Date
}

/** Every block the user has built, newest first. A changed block is one block. */
export async function listBlocks(userId: string): Promise<BlockSummary[]> {
  const rows = await db().program.findMany({
    where: { userId },
    orderBy: { createdAt: 'asc' },
    select: { id: true, rootProgramId: true, name: true, createdAt: true },
  })

  const blocks = new Map<string, BlockSummary>()
  for (const row of rows) {
    const rootProgramId = row.rootProgramId ?? row.id
    const startedAt = blocks.get(rootProgramId)?.startedAt ?? row.createdAt
    blocks.set(rootProgramId, { rootProgramId, name: row.name, startedAt })
  }
  return [...blocks.values()].sort((a, b) => b.startedAt.getTime() - a.startedAt.getTime())
}

/**
 * What each main lift will open on next, by the same rule the session screen uses.
 *
 * Judged for the week the lift next comes up in, because a deload holds what an ordinary week
 * would raise. Once the block is done, that is week one of whatever comes next.
 */
export async function getNextLoads(
  userId: string,
  unit: Unit,
  program: StoredProgram,
): Promise<Map<string, ProgressionVerdict>> {
  const anchors = program.days.flatMap((day) =>
    day.slots.filter((slot) => slot.role === 'ANCHOR').map((slot) => ({ day, slot })),
  )
  const [previous, progress, gym] = await Promise.all([
    getPreviousPerformance(
      userId,
      anchors.map(({ slot }) => slot.exercise.id),
    ),
    getProgramProgress(userId, program.rootProgramId),
    getGymWeights(userId, unit),
  ])
  const schedule = scheduleFor(program, progress)

  const verdicts = new Map<string, { week: number; verdict: ProgressionVerdict }>()
  for (const { day, slot } of anchors) {
    const last = previous.get(slot.exercise.id)
    if (!last) continue

    const days = schedule.days.filter(({ dayIndex }) => dayIndex === day.dayIndex)
    const upcoming = nextScheduledSession({ ...schedule, days })?.weekIndex
    // A lift can anchor two days. The one that comes first is the one that says what is next.
    const week = upcoming ?? Infinity
    const known = verdicts.get(slot.exercise.id)
    if (known && known.week <= week) continue

    verdicts.set(slot.exercise.id, {
      week,
      verdict: progressExercise({
        sets: last.sets,
        prescribedSets: last.prescribedSets,
        daysAway: last.daysAway,
        painLastTime: last.pain,
        repRangeLow: slot.repRangeLow,
        repRangeHigh: slot.repRangeHigh,
        week: weekPrescription(upcoming ?? 1, program.constraints.experience),
        equipment: slot.exercise.equipment,
        unit,
        gym,
      }),
    })
  }

  return new Map([...verdicts].map(([id, { verdict }]) => [id, verdict]))
}

/** Null rather than a crash: an old block's settings may predate a change to their shape. */
function parseConstraints(value: unknown): Constraints | null {
  const parsed = constraintsSchema.safeParse(value)
  return parsed.success ? parsed.data : null
}

function isBudgeted(muscle: string): muscle is BudgetedMuscle {
  return BUDGETED_MUSCLES.some((entry) => entry === muscle)
}
