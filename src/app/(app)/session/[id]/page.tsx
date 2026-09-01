import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'
import { SessionScreen, type SessionSlotView } from '@/components/session/session-screen'
import { requireUser } from '@/lib/auth/guards'
import { db } from '@/lib/db/client'
import { getPersonalBests, getPreviousPerformance, getVolumeAdjustments } from '@/lib/db/sessions'
import { effectiveDay } from '@/lib/program/effective'
import { weekPrescription } from '@/lib/program/progression'
import { exerciseGuideContentSchema } from '@/lib/validation/guide'
import { BUDGETED_MUSCLES, type BudgetedMuscle } from '@/lib/validation/domain'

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
      programDayId: true,
      programDay: {
        select: {
          name: true,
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
                  guide: { select: { cues: true } },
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

  const [previous, bests, logged] = await Promise.all([
    getPreviousPerformance(user.id, exerciseIds),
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
  const adjustments = await getVolumeAdjustments(session.programDayId, session.weekIndex)
  const week = effectiveDay(session.programDay, session.weekIndex, adjustments)

  const slots: SessionSlotView[] = week.slots.map((slot) => ({
    slotId: slot.id,
    exerciseId: slot.exercise.id,
    name: slot.exercise.name,
    slug: slot.exercise.slug,
    targetSets: slot.effectiveSets,
    repRangeLow: slot.repRangeLow,
    repRangeHigh: slot.repRangeHigh,
    restSeconds: slot.restSeconds,
    supersetGroup: slot.supersetGroup,
    previous: previous.get(slot.exercise.id) ?? [],
    personalBest: bests.get(slot.exercise.id) ?? null,
    logged: logged
      .filter((entry) => entry.programSlotId === slot.id)
      .map(({ programSlotId: _slot, ...entry }) => entry),
    firstCue: firstCue(slot.exercise.guide?.cues),
  }))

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
      // Remounting on the server-set count is how a set logged on another device lands here:
      // the realtime handler refreshes, this number changes, and the grid rebuilds from the
      // server rows while the local draft keeps anything half-typed.
      key={logged.length}
      sessionId={session.id}
      dayName={session.programDay.name}
      weekIndex={session.weekIndex}
      rirLabel={weekPrescription(session.weekIndex).label}
      slots={slots}
      muscles={muscles}
    />
  )
}

/** One cue, shown inline above the grid — the rest live behind the exercise's own page. */
function firstCue(cues: unknown): string | null {
  const parsed = exerciseGuideContentSchema.safeParse({ cues })
  const cue = parsed.success ? parsed.data.cues[0] : undefined
  return cue ? `${cue.label}. ${cue.text}` : null
}
