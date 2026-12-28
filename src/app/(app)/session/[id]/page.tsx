import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'
import { SessionScreen, type SessionSlotView } from '@/components/session/session-screen'
import { requireUser } from '@/lib/auth/guards'
import { db } from '@/lib/db/client'
import { getImportedPerformance } from '@/lib/db/history'
import { JOINT_LOAD_SELECT } from '@/lib/db/programs'
import { getPersonalBests, getPreviousPerformance, getVolumeAdjustments } from '@/lib/db/sessions'
import type { JointPainPlan, LiftSwap } from '@/lib/program/adjust'
import type { LiftSwapSummary } from '@/lib/program/autoregulation'
import { constraintsSchema } from '@/lib/program/constraints'
import { effectiveDay } from '@/lib/program/effective'
import { progressExercise, weekPrescription } from '@/lib/program/progression'
import { startingLoadFromHistory } from '@/lib/program/starting-load'
import { warmupRamps } from '@/lib/program/warmup'
import { humanise } from '@/lib/format'
import { findJointPainSwap } from '@/lib/session/joint-pain-swap'
import { exerciseGuideContentSchema } from '@/lib/validation/guide'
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
              exercise: {
                select: {
                  id: true,
                  slug: true,
                  name: true,
                  primaryMuscle: true,
                  equipment: true,
                  secondaryMuscles: true,
                  movementPattern: true,
                  ...JOINT_LOAD_SELECT,
                  guide: { select: { steps: true, cues: true, commonMistakes: true } },
                },
              },
            },
          },
        },
      },
    },
  })

  if (!session) notFound()
  if (session.status !== 'IN_PROGRESS') redirect('/today')

  const exerciseIds = session.programDay.slots.map((slot) => slot.exercise.id)

  const [previous, imported, bests, logged] = await Promise.all([
    getPreviousPerformance(user.id, exerciseIds),
    getImportedPerformance(user.id, exerciseIds),
    getPersonalBests(user.id, exerciseIds),
    // Sets already on the server, so a session picked up on a second device is not blank.
    db().setLog.findMany({
      where: { sessionId: session.id },
      orderBy: { setNumber: 'asc' },
      select: {
        clientId: true,
        programSlotId: true,
        setNumber: true,
        weight: true,
        reps: true,
        rir: true,
      },
    }),
  ])

  // How many sets this week actually asks for: autoregulation applied, then the deload.
  // The grid is built from that rather than from the frozen plan, or the deload week would
  // hand the user exactly as many rows as the hardest week of the block.
  const { dayIndex, program } = session.programDay
  const rootProgramId = program.rootProgramId ?? program.id
  const position = { dayIndex, weekIndex: session.weekIndex }
  const [adjustments, jointPainSwap] = await Promise.all([
    getVolumeAdjustments(user.id, rootProgramId, position),
    findJointPainSwap(user.id, { rootProgramId, ...position, exerciseIds }),
  ])
  const week = effectiveDay(session.programDay, session.weekIndex, adjustments)

  const { experience } = constraintsSchema.parse(program.generatedFromConfig)
  const prescription = weekPrescription(session.weekIndex, experience)

  const ramps = warmupRamps(week.slots)

  const slots: SessionSlotView[] = week.slots.map((slot, index) => {
    const last = previous.get(slot.exercise.id)

    // §7.8's verdict on last session. Null on the first exposure: there is nothing to progress
    // from, so the first set decides the rest as it is logged. See nextStartingLoad.
    const verdict = last
      ? progressExercise({
          sets: last.sets,
          prescribedSets: last.prescribedSets,
          hurtLastTime: last.hurt,
          repRangeLow: slot.repRangeLow,
          repRangeHigh: slot.repRangeHigh,
          week: prescription,
          equipment: slot.exercise.equipment,
          unit: user.unitPreference,
        })
      : null

    const target = {
      repRangeLow: slot.repRangeLow,
      repRangeHigh: slot.repRangeHigh,
      targetRir: prescription.rirHigh,
      equipment: slot.exercise.equipment,
      unit: user.unitPreference,
    }
    const startingLoad = last
      ? null
      : startingLoadFromHistory(imported.get(slot.exercise.id) ?? [], target)

    return {
      slotId: slot.id,
      exerciseId: slot.exercise.id,
      name: slot.exercise.name,
      slug: slot.exercise.slug,
      targetSets: slot.effectiveSets,
      ...target,
      restSeconds: slot.restSeconds,
      supersetGroup: slot.supersetGroup,
      previous: last?.sets ?? [],
      personalBest: bests.get(slot.exercise.id) ?? null,
      logged: logged
        .filter((entry) => entry.programSlotId === slot.id)
        .map(({ programSlotId: _slot, ...entry }) => entry),
      warmup: ramps[index] ?? null,
      firstCue: firstCue(slot.exercise.guide?.cues),
      // Loaded with the session so the guide opens over it rather than navigating away and
      // taking the rest timer with it.
      guide: {
        name: slot.exercise.name,
        summary: [
          slot.exercise.movementPattern ? humanise(slot.exercise.movementPattern) : null,
          humanise(slot.exercise.primaryMuscle),
        ]
          .filter(Boolean)
          .join(' · '),
        content: exerciseGuideContentSchema.parse({
          steps: slot.exercise.guide?.steps ?? [],
          cues: slot.exercise.guide?.cues ?? [],
          commonMistakes: slot.exercise.guide?.commonMistakes ?? [],
        }),
      },
      progression: verdict
        ? {
            action: verdict.action,
            nextWeight: verdict.nextWeight ?? null,
            nextRepTarget: verdict.nextRepTarget,
            reason: verdict.reason,
          }
        : null,
      suggestedWeight: verdict?.nextWeight ?? startingLoad ?? undefined,
      suggestedReps: verdict ? verdict.nextRepTarget : undefined,
    }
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
      rirLabel={prescription.label}
      experience={experience}
      slots={slots}
      muscles={muscles}
      lifts={session.programDay.slots.map(({ exercise }) => ({
        id: exercise.id,
        name: exercise.name,
        kneeLoad: exercise.kneeLoad,
        hipLoad: exercise.hipLoad,
        lowerBackLoad: exercise.lowerBackLoad,
        shoulderLoad: exercise.shoulderLoad,
        elbowLoad: exercise.elbowLoad,
        wristLoad: exercise.wristLoad,
      }))}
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

/** One cue, shown inline above the grid — the rest live behind the exercise's own page. */
function firstCue(cues: unknown): string | null {
  const parsed = exerciseGuideContentSchema.safeParse({ cues })
  const cue = parsed.success ? parsed.data.cues[0] : undefined
  return cue ? `${cue.label}. ${cue.text}` : null
}
