import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { AvoidLift } from '@/components/library/avoid-lift'
import { SwapInPlan } from '@/components/library/swap-in-plan'
import { ExerciseDetailBody } from '@/components/library/exercise-detail'
import { LiftNote } from '@/components/session/lift-note'
import { requireUser } from '@/lib/auth/guards'
import { findExerciseDetail } from '@/lib/db/exercises'
import { getLiftPreference } from '@/lib/db/lift-preferences'
import { getActiveProgram, getLiftChoices } from '@/lib/db/programs'
import { planSwapOptions } from '@/lib/program/plan-swap'

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>
}): Promise<Metadata> {
  const { slug } = await params
  const exercise = await findExerciseDetail(slug)
  return { title: exercise ? `${exercise.name} · Ledger` : 'Not found · Ledger' }
}

export default async function ExercisePage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>
  searchParams: Promise<{ from?: string | string[] }>
}) {
  const user = await requireUser()

  const { slug } = await params
  const fromToday = (await searchParams).from === 'today'
  const exercise = await findExerciseDetail(slug)
  if (!exercise) notFound()
  const [{ note, isAvoided }, options] = await Promise.all([
    getLiftPreference(user.id, exercise.id),
    getPlanSwapOptions(user.id, exercise.id),
  ])

  return (
    <>
      <div className="border-line bg-ink sticky top-0 z-10 -mx-5 border-b px-5 pt-4 pb-2.5">
        <Link href={fromToday ? '/today' : '/library'} className="text-dim py-1 text-[13px]">
          ← {fromToday ? 'Today' : 'Library'}
        </Link>
        <h1 className="mt-1 text-xl font-extrabold tracking-[-0.02em]">{exercise.name}</h1>
      </div>

      <div className="mt-4">
        <LiftNote exerciseId={exercise.id} name={exercise.name} userId={user.id} saved={note} />
        <ExerciseDetailBody exercise={exercise} />
        {exercise.isProgrammable && (
          <div className="mt-6 grid gap-2">
            {options && <SwapInPlan from={exercise} options={options} />}
            <AvoidLift exerciseId={exercise.id} name={exercise.name} isAvoided={isAvoided} />
          </div>
        )}
      </div>
    </>
  )
}

/** Null when the lift is not in the plan. */
async function getPlanSwapOptions(userId: string, liftId: string) {
  const program = await getActiveProgram(userId)
  const isPlanned = program?.days.some((day) =>
    day.slots.some(({ exercise }) => exercise.id === liftId),
  )
  if (!program || !isPlanned) return null
  const { candidates } = await getLiftChoices(userId, program)
  return planSwapOptions(
    program.days.map((day) => ({ ...day, key: day.name })),
    liftId,
    candidates,
    new Set(program.constraints.availableEquipment),
  ).map(({ id, slug, name, equipment }) => ({ id, slug, name, equipment }))
}
