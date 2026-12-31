import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ExerciseDetailBody } from '@/components/library/exercise-detail'
import { requireUser } from '@/lib/auth/guards'
import { findExerciseDetail } from '@/lib/db/exercises'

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
  await requireUser()

  const { slug } = await params
  const fromToday = (await searchParams).from === 'today'
  const exercise = await findExerciseDetail(slug)
  if (!exercise) notFound()

  return (
    <>
      <div className="border-line bg-ink sticky top-0 z-10 -mx-5 border-b px-5 pt-4 pb-2.5">
        <Link href={fromToday ? '/today' : '/library'} className="text-dim py-1 text-[13px]">
          ← {fromToday ? 'Today' : 'Library'}
        </Link>
        <h1 className="mt-1 text-xl font-extrabold tracking-[-0.02em]">{exercise.name}</h1>
      </div>

      <div className="mt-4">
        <ExerciseDetailBody exercise={exercise} />
      </div>
    </>
  )
}
