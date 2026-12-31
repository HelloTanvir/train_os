import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { DeleteWorkout } from '@/components/insights/delete-workout'
import { PastSets } from '@/components/insights/past-sets'
import { Card } from '@/components/ledger/card'
import { LocalDate } from '@/components/ledger/local-date'
import { requireUser } from '@/lib/auth/guards'
import { getWorkout } from '@/lib/db/past-workouts'

export const metadata: Metadata = { title: 'Past workout · Ledger' }

const MINUTE_MS = 60_000

export default async function PastWorkoutPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser()
  const { id } = await params
  const workout = await getWorkout(user.id, id)
  if (!workout) notFound()

  const { startedAt, endedAt, lifts } = workout
  const minutes = endedAt && Math.round((endedAt.getTime() - startedAt.getTime()) / MINUTE_MS)

  return (
    <>
      <div className="border-line bg-ink sticky top-0 z-10 -mx-5 border-b px-5 pt-4 pb-2.5">
        <Link href="/insights/workouts" className="text-dim text-xs">
          ← Past workouts
        </Link>
        <h1 className="mt-1 text-xl font-extrabold tracking-[-0.02em]">{workout.dayName}</h1>
        <p className="text-dim mt-0.5 text-[11.5px]">
          <LocalDate instant={startedAt.toISOString()} /> · week {workout.weekIndex}
          {minutes ? ` · ${minutes} min` : ''}
        </p>
      </div>

      <div className="mt-4">
        {lifts.length > 0 ? (
          <>
            <p className="text-dim mb-3 text-[12.5px] leading-[1.5]">
              Tap a set to correct it. Your next weights and records follow the corrected numbers.
            </p>
            <PastSets sessionId={id} lifts={lifts} unit={user.unitPreference} />
          </>
        ) : (
          <Card>
            <p className="text-dim text-[12.5px] leading-[1.55]">No sets were logged.</p>
          </Card>
        )}

        <DeleteWorkout
          id={id}
          dayName={workout.dayName}
          comesBack={workout.comesBack}
          namesPainfulLift={workout.namesPainfulLift}
        />
      </div>
    </>
  )
}
