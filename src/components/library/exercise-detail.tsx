import { CardLabel } from '@/components/ledger/card'
import { Demonstration } from '@/components/library/demonstration'
import type { ExerciseDetail } from '@/lib/db/exercises'
import { humanise } from '@/lib/format'

/**
 * The detail sheet's content.
 *
 * Renders whatever depth exists and never shows an empty section: an imported exercise has
 * instructions and photographs and no cues, and a heading with nothing under it reads as a
 * bug rather than as an honest gap.
 */
export function ExerciseDetailBody({ exercise }: { exercise: ExerciseDetail }) {
  const guide = exercise.guide?.content
  const cover = exercise.media[0]

  return (
    <div>
      {cover ? (
        <Demonstration media={cover} alt={`${exercise.name} demonstration`} className="mb-3" />
      ) : (
        <div className="border-line bg-raise text-faint mb-3 flex aspect-[16/10] items-center justify-center rounded-lg border text-xs">
          No demonstration yet
        </div>
      )}

      <p className="text-dim text-[12.5px] leading-[1.55]">
        {exercise.movementPattern ? `${humanise(exercise.movementPattern)} · ` : ''}
        {humanise(exercise.primaryMuscle)}
        {exercise.secondaryMuscles.length > 0
          ? ` + ${exercise.secondaryMuscles.map(humanise).join(', ')}`
          : ''}
        {exercise.isUnilateral ? ' · one side at a time' : ''}
      </p>

      {guide && guide.steps.length > 0 && (
        <>
          <CardLabel className="mt-5 mb-2">How to perform</CardLabel>
          <ol className="[counter-reset:step]">
            {guide.steps.map((step) => (
              <li
                key={step}
                className="relative list-none pb-2.5 pl-6 text-[12.5px] leading-[1.5] [counter-increment:step] before:absolute before:top-px before:left-0 before:flex before:size-[17px] before:items-center before:justify-center before:rounded before:border before:border-current/25 before:font-mono before:text-[9.5px] before:text-(--signal) before:content-[counter(step)]"
              >
                {step}
              </li>
            ))}
          </ol>
        </>
      )}

      {guide && guide.cues.length > 0 && (
        <>
          <CardLabel className="mt-5 mb-2">Cues that matter</CardLabel>
          <ul>
            {guide.cues.map((cue) => (
              <li
                key={cue.label}
                className="border-line flex gap-2.5 border-b py-2 text-[12.5px] leading-[1.5] last:border-b-0"
              >
                <span className="text-signal pt-0.5 font-mono text-[11px]">→</span>
                <span>
                  <b>{cue.label}.</b> {cue.text}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}

      {guide && guide.commonMistakes.length > 0 && (
        <>
          <CardLabel className="mt-5 mb-2">Common mistakes</CardLabel>
          <ul>
            {guide.commonMistakes.map((mistake) => (
              <li
                key={mistake.label}
                className="border-line flex gap-2.5 border-b py-2 text-[12.5px] leading-[1.5] last:border-b-0"
              >
                <span className="text-warn pt-0.5 font-mono text-[11px]">✕</span>
                <span>
                  <b>{mistake.label}.</b> {mistake.why}{' '}
                  <span className="text-dim">{mistake.fix}</span>
                </span>
              </li>
            ))}
          </ul>
        </>
      )}

      {exercise.media.length > 1 && (
        <>
          <CardLabel className="mt-5 mb-2">More angles</CardLabel>
          <div className="grid grid-cols-2 gap-2">
            {exercise.media.slice(1).map((item) => (
              <Demonstration
                key={item.id}
                media={item}
                alt={item.angle ? `${exercise.name}, ${item.angle}` : exercise.name}
              />
            ))}
          </div>
        </>
      )}
    </div>
  )
}
