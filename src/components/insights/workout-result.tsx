import type { WorkoutResult as Result } from '@/lib/db/workout-result'
import type { Unit } from '@/lib/validation/domain'

/** What a finished workout came to, and which lifts went better than last time. */
export function WorkoutResult({ result, unit }: { result: Result; unit: Unit }) {
  const { minutes, sets, reps, lifted, beaten } = result
  if (sets === 0) return null

  const weightUnit = unit.toLowerCase()
  const totals = [
    minutes !== null && { label: 'minutes', value: minutes.toLocaleString('en-GB') },
    { label: sets === 1 ? 'set' : 'sets', value: sets.toLocaleString('en-GB') },
    { label: 'reps', value: reps.toLocaleString('en-GB') },
    lifted > 0 && {
      label: `${weightUnit} lifted`,
      value: Math.round(lifted).toLocaleString('en-GB'),
    },
  ].filter((total) => total !== false)

  return (
    <>
      <dl className="flex justify-between gap-3">
        {totals.map(({ label, value }) => (
          <div key={label} className="flex flex-col-reverse">
            <dt className="text-dim text-[11.5px]">{label}</dt>
            <dd className="font-mono text-[19px] font-semibold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      {beaten.length > 0 && (
        <>
          <h3 className="mt-3.5 text-[12.5px] font-semibold">Better than last time</h3>
          <ul className="mt-1">
            {beaten.map(({ name, set, was, isBest }) => (
              <li key={name} className="border-line border-b py-2 last:border-b-0 last:pb-0">
                <p className="text-[13.5px] leading-[1.4]">
                  {name}
                  {isBest && <span className="text-signal font-semibold"> · best yet</span>}
                </p>
                <p className="text-dim font-mono text-[12px] tabular-nums">
                  {formatSet(set, weightUnit)}, was {formatSet(was, weightUnit)}
                </p>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  )
}

function formatSet({ weight, reps }: { weight: number; reps: number }, unit: string): string {
  return weight > 0 ? `${weight} ${unit} × ${reps}` : `${reps} reps`
}
