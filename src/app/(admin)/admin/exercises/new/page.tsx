import type { Metadata } from 'next'
import Link from 'next/link'
import { ExerciseForm } from '@/components/admin/exercise-form'
import { requireContentAdmin } from '@/lib/auth/guards'

export const metadata: Metadata = { title: 'New exercise · Admin' }

export default async function NewExercisePage() {
  await requireContentAdmin()

  return (
    <div>
      <div className="mb-3">
        <Link href="/admin/exercises" className="text-dim text-xs">
          ← Exercises
        </Link>
        <h2 className="mt-1 text-xl font-extrabold tracking-[-0.02em]">Add an exercise</h2>
        <p className="text-dim mt-1.5 text-[12.5px] leading-[1.55]">
          A hand-added exercise is a first-class citizen. Publish it, give it a movement pattern and
          mark it programmable, and the engine can pick it on the next generation. The seed will
          never overwrite it.
        </p>
      </div>

      <ExerciseForm exercise={null} />
    </div>
  )
}
