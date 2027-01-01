import 'server-only'
import type { Prisma } from '@/generated/prisma/client'
import type { Constraints } from '@/lib/program/constraints'
import type { GeneratedProgram } from '@/lib/program/generate'
import type { SlotRole, Split } from '@/lib/validation/domain'
import { programReportSchema, type ProgramReport } from '@/lib/validation/program-report'
import { db } from './client'

export interface ProgramSlotPayload {
  exerciseId: string
  order: number
  role: SlotRole
  targetSets: number
  repRangeLow: number
  repRangeHigh: number
  restSeconds: number
  supersetGroup: string | null
  hasDropSet: boolean
}

export interface ProgramPayload {
  split: Split
  splitName: string
  weeks: number
  /** Carried forward when a block is rebuilt mid-way rather than started over. */
  startAtWeek: number
  constraints: Constraints
  /** The weekdays chosen with a new plan. Left out by a change to a running block, which keeps them. */
  trainingDays?: number[]
  report: ProgramReport
  /**
   * Set when this replaces a block mid-way rather than starting a new one. Progress is
   * recorded against day ids, and a rewrite gives every day a new one, so the lineage is what
   * stops the app forgetting the sessions already finished this week.
   */
  rootProgramId?: string | undefined
  days: { dayIndex: number; name: string; slots: ProgramSlotPayload[] }[]
}

/**
 * Freezes a plan into rows, archiving whatever came before it.
 *
 * One transaction, because the partial unique index allows exactly one active program per
 * user: archiving and inserting have to be the same operation, or a crash between them
 * leaves the user with no program, and an insert before the archive simply fails.
 */
export async function saveProgram(userId: string, payload: ProgramPayload): Promise<string> {
  return db().$transaction(async (tx) => {
    const blockNumber = (await tx.program.count({ where: { userId } })) + 1

    await tx.program.updateMany({
      where: { userId, status: 'ACTIVE' },
      data: { status: 'ARCHIVED', archivedAt: new Date() },
    })

    const program = await tx.program.create({
      data: {
        userId,
        name: `Block ${blockNumber} · ${payload.splitName}`,
        split: payload.split,
        weeks: payload.weeks,
        currentWeek: payload.startAtWeek,
        status: 'ACTIVE',
        generatedFromConfig: payload.constraints,
        generationReport: forStorage(payload.report),
        rootProgramId: payload.rootProgramId ?? null,
        days: {
          create: payload.days.map((day) => ({
            dayIndex: day.dayIndex,
            name: day.name,
            slots: { create: day.slots },
          })),
        },
      },
      select: { id: true },
    })

    if (payload.trainingDays) {
      await tx.user.update({
        where: { id: userId },
        data: { trainingDays: payload.trainingDays },
      })
    }

    return program.id
  })
}

/**
 * Scoped by user for the same reason skipDay is: the only current caller reads the program
 * by user id first, but a function that will happily advance any program by id is a footgun
 * left lying about for the next caller.
 */
export async function setCurrentWeek(
  userId: string,
  programId: string,
  week: number,
): Promise<void> {
  const updated = await db().program.updateMany({
    where: { id: programId, userId },
    data: { currentWeek: week },
  })
  if (updated.count === 0) throw new Error('That program does not belong to you.')
}

export async function setTrainingDays(userId: string, trainingDays: number[]): Promise<void> {
  await db().user.update({ where: { id: userId }, data: { trainingDays } })
}

/**
 * Prisma's Json input type requires a structural index signature, which no named interface
 * has. The report is validated against its own schema first, so the cast restates what the
 * parse has already checked rather than asserting anything new.
 */
function forStorage(report: ProgramReport): Prisma.InputJsonObject {
  return programReportSchema.parse(report) as unknown as Prisma.InputJsonObject
}

/** Flattens composed or generated days into the shape the writer stores. */
export function daysToPayload(
  days: readonly {
    dayIndex: number
    name: string
    slots: readonly {
      exercise: { id: string }
      order: number
      role: SlotRole
      targetSets: number
      repRangeLow: number
      repRangeHigh: number
      restSeconds: number
      supersetGroup: string | null
      hasDropSet: boolean
    }[]
  }[],
): ProgramPayload['days'] {
  return days.map((day) => ({
    dayIndex: day.dayIndex,
    name: day.name,
    slots: day.slots.map((slot) => ({
      exerciseId: slot.exercise.id,
      order: slot.order,
      role: slot.role,
      targetSets: slot.targetSets,
      repRangeLow: slot.repRangeLow,
      repRangeHigh: slot.repRangeHigh,
      restSeconds: slot.restSeconds,
      supersetGroup: slot.supersetGroup,
      hasDropSet: slot.hasDropSet,
    })),
  }))
}

function reportFrom(generated: GeneratedProgram): ProgramReport {
  return {
    splitName: generated.splitName,
    splitRationale: generated.splitRationale,
    estimatedMinutesPerDay: generated.estimatedMinutesPerDay,
    ledger: generated.ledger,
    notes: generated.notes,
    uncovered: generated.uncovered,
    trimmed: generated.trimmed,
    carried: generated.carried,
  }
}

/** A freshly generated block in the shape the writer stores. */
export function payloadFrom(
  constraints: Constraints,
  generated: GeneratedProgram,
  startAtWeek: number,
): ProgramPayload {
  return {
    split: generated.split,
    splitName: generated.splitName,
    weeks: generated.weeks,
    startAtWeek,
    constraints,
    report: reportFrom(generated),
    days: daysToPayload(generated.days),
  }
}
