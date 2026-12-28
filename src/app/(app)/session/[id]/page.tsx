import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'
import { SessionScreen } from '@/components/session/session-screen'
import { requireUser } from '@/lib/auth/guards'
import { db } from '@/lib/db/client'
import { CATALOGUE_SELECT } from '@/lib/db/programs'
import { getVolumeAdjustments } from '@/lib/db/sessions'
import type { JointPainPlan, LiftSwap } from '@/lib/program/adjust'
import type { LiftSwapSummary } from '@/lib/program/autoregulation'
import { constraintsSchema } from '@/lib/program/constraints'
import { effectiveDay } from '@/lib/program/effective'
import { weekPrescription } from '@/lib/program/progression'
import { findJointPainSwap } from '@/lib/session/joint-pain-swap'
import { getSessionSlots } from '@/lib/session/session-slots'
import {
  BUDGETED_MUSCLES,
  JOINT_ANSWERS,
  type BudgetedMuscle,
  type JointAnswer,
} from '@/lib/validation/domain'

export const metadata: Metadata = { title: 'Session · Ledger' }

export default async function SessionPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser()
  const { id } = await params

  const session = await db().session.findFirst({
    where: { id, userId: user.id },
    select: {
      id: true,
      status: true,
      weekIndex: true,
      programDay: {
        select: {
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
        },
      },
    },
  })

  if (!session) notFound()
  if (session.status !== 'IN_PROGRESS') redirect('/today')

  const exerciseIds = session.programDay.slots.map((slot) => slot.exercise.id)

  // How many sets this week actually asks for: autoregulation applied, then the deload.
  // The grid is built from that rather than from the frozen plan, or the deload week would
  // hand the user exactly as many rows as the hardest week of the block.
  const { dayIndex, program } = session.programDay
  const rootProgramId = program.rootProgramId ?? program.id
  const position = { dayIndex, weekIndex: session.weekIndex }
  const [adjustments, jointPainSwap, logged] = await Promise.all([
    getVolumeAdjustments(user.id, rootProgramId, position),
    findJointPainSwap(user.id, { rootProgramId, ...position, exerciseIds }),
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
  const constraints = constraintsSchema.parse(program.generatedFromConfig)
  const slots = await getSessionSlots(user, {
    slots: week.slots,
    weekIndex: session.weekIndex,
    constraints,
    logged,
  })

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
      rirLabel={weekPrescription(session.weekIndex, constraints.experience).label}
      experience={constraints.experience}
      slots={slots}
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
