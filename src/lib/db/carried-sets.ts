import 'server-only'
import { learnCarriedSets, type AnsweredWorkout, type CarriedSets } from '@/lib/program/carry'
import type { PreviousBlock } from '@/lib/program/compose'
import { effectiveDay } from '@/lib/program/effective'
import { LONG_ABSENCE_DAYS } from '@/lib/program/missed'
import { daysBetween } from '@/lib/program/schedule'
import type { BudgetedMuscle } from '@/lib/validation/domain'
import { db } from './client'
import { getPreviousBlock, type StoredProgram } from './programs'
import { programLineage } from './sessions'

/**
 * The active block as the one replacing it needs to see it, feedback included. The rebuild preview
 * and the save both read it from here, so they build the same plan.
 */
export async function getBlockToReplace(
  userId: string,
  program: StoredProgram,
  at: Date = new Date(),
): Promise<PreviousBlock> {
  const [block, sets] = await Promise.all([
    getPreviousBlock(userId, program),
    getCarriedSets(userId, program, at),
  ])
  const { plan, priorityMuscles, experience } = program.constraints
  return { ...block, carried: { sets, plan, priorityMuscles, experience } }
}

/** Worked out from the log each time, so a workout that arrives late from a phone still counts. */
export async function getCarriedSets(
  userId: string,
  program: StoredProgram,
  at: Date = new Date(),
): Promise<CarriedSets> {
  const inBlock = { programDay: { program: programLineage(userId, program.rootProgramId) } }
  const [sessions, adjustments, lastSession] = await Promise.all([
    db().session.findMany({
      where: { userId, status: 'COMPLETED', feedback: { isNot: null }, ...inBlock },
      select: {
        weekIndex: true,
        feedback: { select: { pump: true, soreness: true, jointPain: true, workload: true } },
        setLogs: { where: { isWarmup: false, isDropSet: false }, select: { programSlotId: true } },
        programDay: {
          select: {
            dayIndex: true,
            slots: {
              select: {
                id: true,
                order: true,
                role: true,
                targetSets: true,
                exercise: { select: { primaryMuscle: true } },
              },
            },
          },
        },
      },
    }),
    db().volumeAdjustment.findMany({
      where: inBlock,
      orderBy: { createdAt: 'asc' },
      select: {
        weekIndex: true,
        muscle: true,
        setDelta: true,
        programDay: { select: { dayIndex: true } },
      },
    }),
    db().session.findFirst({
      where: { userId, status: 'COMPLETED' },
      orderBy: { startedAt: 'desc' },
      select: { startedAt: true },
    }),
  ])

  const workouts = sessions.flatMap(
    ({ weekIndex, feedback, setLogs, programDay }): AnsweredWorkout[] => {
      if (!feedback) return []
      const deltas = adjustments
        .filter(
          (entry) =>
            entry.weekIndex === weekIndex && entry.programDay.dayIndex === programDay.dayIndex,
        )
        .map((entry) => [entry.muscle as BudgetedMuscle, entry.setDelta] as const)
      const { isDeload, slots } = effectiveDay(programDay, weekIndex, new Map(deltas))
      const answered = slots.map((slot) => ({
        ...slot,
        doneSets: setLogs.filter((set) => set.programSlotId === slot.id).length,
      }))
      return [{ isDeload, feedback, slots: answered }]
    },
  )

  return learnCarriedSets({
    carried: program.report?.carried ?? {},
    workouts,
    days: program.days,
    isLongBreak: lastSession !== null && daysBetween(lastSession.startedAt, at) > LONG_ABSENCE_DAYS,
  })
}
