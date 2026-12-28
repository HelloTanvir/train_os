import type { LiftReview } from '@/lib/insights/block-review'
import type { PerformedSet, ProgressionVerdict } from '@/lib/program/progression'
import type { Unit } from '@/lib/validation/domain'

/** Each main lift's best set at the start and end of a block, and what it opens on next. */
export function LiftProgress({
  lifts,
  nextLoads,
  unit,
}: {
  lifts: readonly LiftReview[]
  nextLoads: ReadonlyMap<string, ProgressionVerdict>
  unit: Unit
}) {
  return (
    <>
      <p className="text-faint mt-1.5 text-[11px] leading-[1.5]">
        Best set of the first session and of the last, leaving out the deload.
      </p>
      <ul className="mt-1">
        {lifts.map((lift) => {
          const next = lift.isInPlan ? nextLoads.get(lift.exerciseId) : undefined
          const weight = next && (next.nextWeight ?? lift.last?.weight)

          return (
            <li key={lift.exerciseId} className="border-line border-b py-2.5 last:border-b-0">
              <div className="text-[13px] font-semibold">{lift.name}</div>
              <div className="text-dim mt-0.5 font-mono text-[11.5px]">{describe(lift, unit)}</div>
              {next && (
                <p className="text-dim mt-1 text-[12px] leading-[1.5]">
                  Next time: {weight ? `${weight} ${unit.toLowerCase()}, ` : ''}aim for{' '}
                  {next.nextRepTarget} reps. {next.reason}
                </p>
              )}
              {!lift.isInPlan && (
                <p className="text-dim mt-1 text-[12px] leading-[1.5]">
                  Taken out during the block. The reason is below.
                </p>
              )}
            </li>
          )
        })}
      </ul>
    </>
  )
}

function describe({ first, last, sessions }: LiftReview, unit: Unit): string {
  if (!first || !last) return 'Not trained'
  if (sessions === 1) return `${formatSet(last, unit)}, one session`
  return `${formatSet(first, unit)} → ${formatSet(last, unit)}, ${sessions} sessions`
}

function formatSet({ weight, reps }: PerformedSet, unit: Unit): string {
  return weight > 0 ? `${weight} ${unit.toLowerCase()} × ${reps}` : `${reps} reps`
}
