'use client'

import { Minus, Plus } from 'lucide-react'
import { Button } from '@/components/ledger/button'
import { TickFeedback } from '@/components/ledger/tick-feedback'
import { SegmentedField } from '@/components/program/choice-controls'
import {
  isOtherLift,
  previousSet,
  suggestedSet,
  type LoggedSet,
  type SlotInput,
} from '@/lib/session/use-session-log'
import { loadIncrement, roundToIncrement } from '@/lib/training/load'
import type { Unit } from '@/lib/validation/domain'

/** Past five, "how many more" is a guess, and the answer is the same: too light. */
export const REPS_LEFT = [0, 1, 2, 3, 4, 5] as const

/**
 * Logging one lift: the sets done so far, and the one to do now.
 *
 * Only the next set can be typed into, because this is used standing up with one hand and a wet
 * thumb, and twenty rows of small fields left the right one to be found every time. The numbers to
 * attempt are already on screen, so the common case, doing what it says, is one tap on the button.
 */
export function SetEntry({
  slot,
  sets,
  exerciseName,
  liftNames,
  unit,
  refusal,
  onChange,
  onComplete,
  onUndo,
}: {
  slot: SlotInput
  sets: readonly LoggedSet[]
  exerciseName: string
  /** Every lift this slot can be done as, by id. */
  liftNames: ReadonlyMap<string, string>
  unit: Unit
  /** Why the last tap on the button did not take. */
  refusal: string | undefined
  onChange: (index: number, patch: Partial<LoggedSet>) => void
  onComplete: (index: number) => void
  onUndo: (index: number) => void
}) {
  const index = sets.findIndex((set) => !set.done)
  const current = sets[index]

  return (
    <div>
      <DoneSets {...{ slot, sets, liftNames, unit, onUndo }} />
      {current && (
        <NextSet
          {...{ slot, sets, index, exerciseName, unit, refusal }}
          set={current}
          onChange={(patch) => onChange(index, patch)}
          onComplete={() => onComplete(index)}
        />
      )}
    </div>
  )
}

function DoneSets({
  slot,
  sets,
  liftNames,
  unit,
  onUndo,
}: {
  slot: SlotInput
  sets: readonly LoggedSet[]
  liftNames: ReadonlyMap<string, string>
  unit: Unit
  onUndo: (index: number) => void
}) {
  if (!sets.some((set) => set.done)) return null

  return (
    <div className="mb-3">
      <ul className="flex flex-wrap gap-1.5">
        {sets.map((set, index) => {
          if (!set.done) return null
          // A set done before the slot was swapped keeps the name of the lift it was.
          const otherLift = isOtherLift(slot, set) && liftNames.get(set.exerciseId ?? '')
          return (
            <li key={set.clientId}>
              <TickFeedback done>
                <button
                  type="button"
                  aria-label={`Change set ${index + 1}, ${set.weight} ${unit.toLowerCase()} × ${set.reps}${otherLift ? `, ${otherLift}` : ''}`}
                  onClick={() => onUndo(index)}
                  className="border-line bg-raise min-h-11 rounded-lg border px-3 text-left font-mono text-[13px] tabular-nums"
                >
                  <span className="text-signal mr-1.5">✓</span>
                  {set.weight} × {set.reps}
                  {set.isPersonalRecord && (
                    <span className="text-signal ml-1.5 text-[10px] font-extrabold">PR</span>
                  )}
                  {otherLift && (
                    <span className="text-dim block pb-1 font-sans text-[10.5px]">{otherLift}</span>
                  )}
                </button>
              </TickFeedback>
            </li>
          )
        })}
      </ul>
      <p className="text-faint mt-1.5 text-[11px]">Tap a set to change it.</p>
    </div>
  )
}

function NextSet({
  slot,
  sets,
  set,
  index,
  exerciseName,
  unit,
  refusal,
  onChange,
  onComplete,
}: {
  slot: SlotInput
  sets: readonly LoggedSet[]
  set: LoggedSet
  index: number
  exerciseName: string
  unit: Unit
  refusal: string | undefined
  onChange: (patch: Partial<LoggedSet>) => void
  onComplete: () => void
}) {
  const last = previousSet(slot, sets, index)
  // What to attempt today, not always what was done last time, so following it is one tap.
  const suggested = suggestedSet(slot, sets, index)
  const increment = loadIncrement(slot.equipment, unit)
  const label = `${exerciseName} set ${index + 1}`
  const unitName = unit.toLowerCase()

  const stepWeight = (direction: 1 | -1) => {
    const from = Number(set.weight || suggested.weight || 0)
    if (!Number.isFinite(from)) return
    const to = roundToIncrement(from + direction * increment, increment)
    onChange({ weight: String(Math.max(to, 0)) })
  }
  const stepReps = (direction: 1 | -1) => {
    const from = Number(set.reps || suggested.reps)
    onChange({
      reps: String(from ? Math.max(from + direction, 1) : slot.repRangeLow),
    })
  }

  return (
    <div>
      <div className="grid grid-cols-2 gap-3">
        <Stepper
          caption={slot.equipment === 'BODYWEIGHT' ? `Added ${unitName}` : `Weight, ${unitName}`}
          label={`${label} weight`}
          value={set.weight}
          suggested={suggested.weight}
          inputMode="decimal"
          onChange={(weight) => onChange({ weight })}
          onStep={stepWeight}
        />
        <Stepper
          caption="Reps"
          label={`${label} reps`}
          value={set.reps}
          suggested={suggested.reps}
          inputMode="numeric"
          onChange={(reps) => onChange({ reps })}
          onStep={stepReps}
        />
      </div>

      {last && (
        <p className="text-dim mt-2 text-[11.5px]">
          Last time{' '}
          <span className="font-mono tabular-nums">
            {last.weight} × {last.reps}
          </span>
        </p>
      )}

      <div className="mt-3">
        <SegmentedField
          legend="How many more reps could you have done?"
          name={`reps-left-${set.clientId}`}
          options={REPS_LEFT}
          value={Number(set.rir === '' ? slot.targetRir : set.rir)}
          onChange={(repsLeft) => onChange({ rir: String(repsLeft) })}
          format={(repsLeft) => (repsLeft === 5 ? '5+' : String(repsLeft))}
        />
      </div>

      {refusal ? (
        <p className="text-warn mb-2 text-[12px] leading-[1.4]" role="status">
          {refusal}
        </p>
      ) : null}

      <Button onClick={onComplete} className="min-h-14 text-[14px]">
        Done, set {index + 1} of {sets.length}
      </Button>
    </div>
  )
}

const STEP = 'text-bone flex h-13 w-11 flex-none items-center justify-center'

/** A number with a button on each side, big enough to hit without looking twice. */
export function Stepper({
  caption,
  label,
  value,
  suggested,
  inputMode,
  onChange,
  onStep,
}: {
  caption: string
  label: string
  value: string
  suggested?: number | undefined
  inputMode: 'decimal' | 'numeric'
  onChange: (value: string) => void
  onStep: (direction: 1 | -1) => void
}) {
  return (
    <div>
      <p className="text-dim mb-1.5 text-[11.5px]" aria-hidden>
        {caption}
      </p>
      <div className="bg-raise border-line focus-within:border-signal flex items-center rounded-lg border">
        <button
          type="button"
          aria-label={`Less, ${label}`}
          onClick={() => onStep(-1)}
          className={STEP}
        >
          <Minus size={18} aria-hidden />
        </button>
        <input
          aria-label={label}
          inputMode={inputMode}
          value={value}
          placeholder={String(suggested ?? '–')}
          onChange={(event) => onChange(event.target.value)}
          className={`h-13 w-full min-w-0 bg-transparent text-center font-mono text-xl font-bold tabular-nums outline-none ${
            suggested === undefined ? 'placeholder:text-faint' : 'placeholder:text-bone'
          }`}
        />
        <button
          type="button"
          aria-label={`More, ${label}`}
          onClick={() => onStep(1)}
          className={STEP}
        >
          <Plus size={18} aria-hidden />
        </button>
      </div>
    </div>
  )
}
