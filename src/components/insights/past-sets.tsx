'use client'

import { useState } from 'react'
import { Button } from '@/components/ledger/button'
import { Card } from '@/components/ledger/card'
import { SegmentedField } from '@/components/program/choice-controls'
import { REPS_LEFT, Stepper } from '@/components/session/set-entry'
import type { PastWorkout } from '@/lib/db/past-workouts'
import { correctSetAction } from '@/lib/session/actions'
import type { Unit } from '@/lib/validation/domain'
import { setCorrectionSchema, type SetCorrection } from '@/lib/validation/session'

type PastSet = PastWorkout['lifts'][number]['sets'][number]

/** What was lifted. A tap on a set corrects it, because one wrong weight steers the next one. */
export function PastSets({
  sessionId,
  lifts,
  unit,
}: {
  sessionId: string
  lifts: PastWorkout['lifts']
  unit: Unit
}) {
  const [editingId, setEditingId] = useState<string | null>(null)

  return lifts.map((lift) => {
    const index = lift.sets.findIndex((set) => set.clientId === editingId)
    const editing = lift.sets[index]
    return (
      <Card key={lift.exerciseId}>
        <h2 className="text-[15px] font-bold">{lift.name}</h2>
        <ul className="mt-2 flex flex-wrap gap-1.5">
          {lift.sets.map((set, at) => (
            <li key={set.clientId}>
              <button
                type="button"
                aria-expanded={set === editing}
                aria-label={`${set.isDropSet ? 'Drop set' : `Set ${at + 1}`}, ${set.weight} ${unit.toLowerCase()} × ${set.reps}`}
                onClick={() => setEditingId(set === editing ? null : set.clientId)}
                className={`bg-raise min-h-11 rounded-lg border px-3 font-mono text-[13px] tabular-nums ${
                  set === editing ? 'border-signal' : 'border-line'
                }`}
              >
                {set.isDropSet && <span className="text-dim mr-1.5 font-sans">drop</span>}
                {set.weight} × {set.reps}
              </button>
            </li>
          ))}
        </ul>
        {editing && (
          <CorrectSet
            key={editing.clientId}
            set={editing}
            label={`${lift.name} ${editing.isDropSet ? 'drop set' : 'set'} ${index + 1}`}
            unit={unit}
            onSave={async (correction) => {
              const { error } = await correctSetAction(sessionId, editing.clientId, correction)
              if (!error) setEditingId(null)
              return error
            }}
          />
        )}
      </Card>
    )
  })
}

function CorrectSet({
  set,
  label,
  unit,
  onSave,
}: {
  set: PastSet
  label: string
  unit: Unit
  onSave: (correction: SetCorrection | null) => Promise<string | null>
}) {
  const [weight, setWeight] = useState(String(set.weight))
  const [reps, setReps] = useState(String(set.reps))
  const [rir, setRir] = useState(set.rir)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const save = async (correction: SetCorrection | null) => {
    setBusy(true)
    setError(null)
    try {
      setError(await onSave(correction))
    } catch {
      setError('That did not work. Check your signal and try again.')
    } finally {
      setBusy(false)
    }
  }

  const submit = () => {
    const typed = setCorrectionSchema.safeParse({
      weight: weight.trim() === '' ? undefined : Number(weight),
      reps: Number(reps),
      rir,
    })
    if (typed.success) void save(typed.data)
    else setError('Check the numbers. A set needs a weight and at least one rep.')
  }

  const step = (value: string, by: number, least: number) =>
    String(Math.max((Number(value) || 0) + by, least))

  return (
    <div className="border-line mt-3 border-t pt-3">
      <div className="grid grid-cols-2 gap-3">
        <Stepper
          caption={`Weight, ${unit.toLowerCase()}`}
          label={`${label} weight`}
          value={weight}
          inputMode="decimal"
          onChange={setWeight}
          onStep={(direction) => setWeight(step(weight, direction, 0))}
        />
        <Stepper
          caption="Reps"
          label={`${label} reps`}
          value={reps}
          inputMode="numeric"
          onChange={setReps}
          onStep={(direction) => setReps(step(reps, direction, 1))}
        />
      </div>
      <div className="mt-3">
        <SegmentedField
          legend="Reps left"
          name={`reps-left-${set.clientId}`}
          options={REPS_LEFT}
          value={Math.min(rir, 5)}
          onChange={setRir}
          format={(repsLeft) => (repsLeft === 5 ? '5+' : String(repsLeft))}
        />
      </div>
      <p className="text-warn mb-2 text-[12px] empty:hidden" role="alert">
        {error}
      </p>
      <div className="grid gap-2">
        <Button onClick={submit} disabled={busy}>
          Save set
        </Button>
        <Button variant="ghost" onClick={() => void save(null)} disabled={busy}>
          Delete set
        </Button>
      </div>
    </div>
  )
}
