import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ExerciseForm } from '@/components/admin/exercise-form'
import { GuideEditor } from '@/components/admin/guide-editor'
import { MediaManager } from '@/components/admin/media-manager'
import { requireContentAdmin } from '@/lib/auth/guards'
import { findAdminExercise } from '@/lib/db/admin-exercises'
import { humanise } from '@/lib/format'

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>
}): Promise<Metadata> {
  const { id } = await params
  const exercise = await findAdminExercise(id)
  return { title: exercise ? `${exercise.name} · Admin` : 'Not found · Admin' }
}

export default async function AdminExercisePage({ params }: { params: Promise<{ id: string }> }) {
  await requireContentAdmin()

  const { id } = await params
  const exercise = await findAdminExercise(id)
  if (!exercise) notFound()

  return (
    <div>
      <div className="mb-3">
        <Link href="/admin/exercises" className="text-dim text-xs">
          ← Exercises
        </Link>
        <h2 className="mt-1 text-xl font-extrabold tracking-[-0.02em]">{exercise.name}</h2>
        <p className="text-faint mt-0.5 text-[11px]">
          {humanise(exercise.source)} ·{' '}
          <Link href={`/library/${exercise.slug}`} className="underline">
            see it as a user does
          </Link>
        </p>
      </div>

      <ExerciseForm
        exercise={exercise}
        editedFields={exercise.editedFields}
        source={exercise.source}
      />

      <GuideEditor
        exerciseId={exercise.id}
        depth={exercise.guide?.depth ?? 'CUES_ONLY'}
        content={exercise.guide?.content ?? { steps: [], cues: [], commonMistakes: [] }}
      />

      <MediaManager exerciseId={exercise.id} media={exercise.media} />
    </div>
  )
}
