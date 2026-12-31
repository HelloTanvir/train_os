import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'
import { z } from 'zod'
import { SessionScreen } from '@/components/session/session-screen'
import { requireUser } from '@/lib/auth/guards'
import { db } from '@/lib/db/client'
import { CATALOGUE_SELECT } from '@/lib/db/programs'
import { getAvoidedIds } from '@/lib/db/lift-preferences'
import { getVolumeAdjustments } from '@/lib/db/sessions'
import type { JointPainPlan, LiftSwap } from '@/lib/program/adjust'
import type { LiftSwapSummary } from '@/lib/program/autoregulation'
import { constraintsSchema } from '@/lib/program/constraints'
import { effectiveDay } from '@/lib/program/effective'
import { findJointPainSwap } from '@/lib/session/joint-pain-swap'
import { getLiftOptions, getSessionSlots } from '@/lib/session/session-slots'
import {
  BUDGETED_MUSCLES,
  JOINT_ANSWERS,
  type BudgetedMuscle,
  type JointAnswer,
} from '@/lib/validation/domain'

export const metadata: Metadata = { title: 'Session · Ledger' }

const DAY_SELECT = {
  name: true,
  dayIndex: true,
  program: {
    select: { id: true, rootProgramId: true, weeks: true, generatedFromConfig: true },
  },
  slots: {
    orderBy: { order: 'asc' },
    select: {
      id: true,
      order: true,
      role: true,
      targetSets: true,
      repRangeLow: true,
      repRangeHigh: true,
      restSeconds: true,
      supersetGroup: true,
      exercise: { select: CATALOGUE_SELECT },
    },
  },
} as const

/**
 * The session, or the plan for one that this address will have once it is started.
 *
 * The second is how a workout opens with no signal: the phone saves this page before the workout
 * exists. It is the same page at the same address, so when the session does arrive it is brought up
 * to date in place and the rest timer keeps running.
 */
async function findSession(userId: string, id: string, planned: Planned) {
  const session = await db().session.findFirst({
    where: { id, userId },
    select: { id: true, status: true, weekIndex: true, programDay: { select: DAY_SELECT } },
  })
  if (session) return session

  const wanted = plannedSchema.safeParse({ ...planned, id })
  if (!wanted.success) return null
  const programDay = await db().programDay.findFirst({
    where: { id: wanted.data.day, program: { userId } },
    select: DAY_SELECT,
  })
  if (!programDay || wanted.data.week > programDay.program.weeks) return null
  return { id, status: 'IN_PROGRESS' as const, weekIndex: wanted.data.week, programDay }
}

type Planned = Record<string, string | string[] | undefined>

/** What sessionPath in lib/session/waiting.ts puts in the address. */
const plannedSchema = z.object({
  id: z.uuid(),
  day: z.string().min(1),
  week: z.coerce.number().int().min(1),
})

export default async function SessionPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<Planned>
}) {
  const user = await requireUser()
  const { id } = await params
  const session = await findSession(user.id, id, await searchParams)

  if (!session) notFound()
  if (session.status !== 'IN_PROGRESS') redirect('/today')

  const exerciseIds = session.programDay.slots.map((slot) => slot.exercise.id)

  // How many sets this week actually asks for: autoregulation applied, then the deload.
  // The grid is built from that rather than from the frozen plan, or the deload week would
  // hand the user exactly as many rows as the hardest week of the block.
  const { dayIndex, program } = session.programDay
  const rootProgramId = program.rootProgramId ?? program.id
  const position = { dayIndex, weekIndex: session.weekIndex }
  const [adjustments, jointPainSwap, excludedExerciseIds, logged] = await Promise.all([
    getVolumeAdjustments(user.id, rootProgramId, position),
    findJointPainSwap(user.id, { rootProgramId, ...position, exerciseIds }),
    getAvoidedIds(user.id),
    db().setLog.findMany({
      where: { sessionId: session.id },
      orderBy: { setNumber: 'asc' },
      select: {
        clientId: true,
        exerciseId: true,
        programSlotId: true,
        setNumber: true,
        weight: true,
        reps: true,
        rir: true,
      },
    }),
  ])
  const week = effectiveDay(session.programDay, session.weekIndex, adjustments)
  const constraints = {
    ...constraintsSchema.parse(program.generatedFromConfig),
    excludedExerciseIds,
  }
  const [slots, liftOptions] = await Promise.all([
    getSessionSlots(user, {
      slots: week.slots,
      weekIndex: session.weekIndex,
      constraints,
      logged,
    }),
    getLiftOptions(user.id, constraints),
  ])

  const budgeted = new Set<string>(BUDGETED_MUSCLES)
  const muscles = [
    ...new Set(
      session.programDay.slots
        .map((slot) => slot.exercise.primaryMuscle)
        .filter((muscle): muscle is BudgetedMuscle => budgeted.has(muscle)),
    ),
  ]

  return (
    <SessionScreen
      // One screen per session. It is not remounted when the server's sets change, because that
      // would close the rest timer; useSessionLog merges them instead.
      key={session.id}
      sessionId={session.id}
      userId={user.id}
      dayName={session.programDay.name}
      weekIndex={session.weekIndex}
      totalWeeks={session.programDay.program.weeks}
      experience={constraints.experience}
      plannedSlots={slots}
      liftOptions={liftOptions}
      muscles={muscles}
      jointPainPlans={jointPainSwap && summarisePlans(jointPainSwap.plans)}
      unit={user.unitPreference}
    />
  )
}

/** The browser needs names and outcomes, not two whole exercises per joint. */
function summarisePlans(
  plans: Record<JointAnswer, JointPainPlan>,
): Record<JointAnswer, JointPainPlan<LiftSwapSummary>> {
  const summarise = (swaps: readonly LiftSwap[]): LiftSwapSummary[] =>
    swaps.map(({ from, to, outcome }) => ({
      exerciseId: from.id,
      from: from.name,
      to: to?.name ?? null,
      outcome,
    }))

  return Object.fromEntries(
    JOINT_ANSWERS.map((answer) => [
      answer,
      {
        named: summarise(plans[answer].named),
        guessed: summarise(plans[answer].guessed),
      },
    ]),
  ) as Record<JointAnswer, JointPainPlan<LiftSwapSummary>>
}
