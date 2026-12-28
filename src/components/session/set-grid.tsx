'use client'

import { TickFeedback } from '@/components/ledger/tick-feedback'
import {
  isOtherLift,
  previousSet,
  suggestedSet,
  type LoggedSet,
  type SlotInput,
} from '@/lib/session/use-session-log'
import type { Unit } from '@/lib/validation/domain'

const COLUMNS = 'grid grid-cols-[18px_1fr_1fr_38px_44px_34px] items-center gap-1.5'

/**
 * The set grid.
 *
 * Every field is a real labelled input with a numeric keypad hint, because this is used
 * standing up with one hand and a wet thumb. Last session's numbers sit in the placeholder
 * and in the ghost column, so the common case — repeat what you did — is one tap on the
 * tick and nothing typed at all.
 */
export function SetGrid({
  slot,
  sets,
  exerciseName,
  liftNames,
  unit,
  refusals,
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
  /** Keyed `slotId:index`. Why the last tick on that row did not take. */
  refusals: Record<string, string>
  onChange: (index: number, patch: Partial<LoggedSet>) => void
  onComplete: (index: number) => void
  onUndo: (index: number) => void
}) {
  return (
    <div>
      <div className={`${COLUMNS} border-line text-faint mb-1 border-b pb-1.5`}>
        <div className="text-left text-[8.5px] tracking-[0.1em] uppercase">#</div>
        <div className="text-center text-[8.5px] tracking-[0.1em] uppercase">{unit}</div>
        <div className="text-center text-[8.5px] tracking-[0.1em] uppercase">Reps</div>
        <div className="text-center text-[8.5px] tracking-[0.1em] uppercase">RIR</div>
        <div className="text-center text-[8.5px] tracking-[0.1em] uppercase">Last</div>
        <div />
      </div>

      {sets.map((set, index) => {
        // A set ticked before the slot was swapped keeps the name of the lift it was.
        const otherLift = isOtherLift(slot, set) && liftNames.get(set.exerciseId ?? '')
        const liftName = otherLift || exerciseName
        const ghost = otherLift ? undefined : previousSet(slot, sets, index)
        // The placeholder is what to attempt today, not always what was done last time, so
        // repeating the prescription is still one tap.
        const suggested = suggestedSet(slot, sets, index)
        const refusal = refusals[`${slot.slotId}:${index}`]
        return (
          <div key={set.clientId}>
            <div className={`${COLUMNS} py-1`}>
              <div
                className={`font-mono text-xs ${set.isPersonalRecord ? 'text-signal' : 'text-faint'}`}
              >
                {set.isPersonalRecord ? (
                  <span className="text-[8px] font-extrabold">PR</span>
                ) : (
                  index + 1
                )}
              </div>

              <NumberField
                label={`${liftName} set ${index + 1} weight`}
                value={set.weight}
                placeholder={String(suggested.weight ?? '–')}
                inputMode="decimal"
                done={set.done}
                onChange={(weight) => onChange(index, { weight })}
              />
              <NumberField
                label={`${liftName} set ${index + 1} reps`}
                value={set.reps}
                placeholder={String(suggested.reps ?? '–')}
                inputMode="numeric"
                done={set.done}
                onChange={(reps) => onChange(index, { reps })}
              />
              <NumberField
                label={`${liftName} set ${index + 1} reps in reserve`}
                value={set.rir}
                placeholder={String(slot.targetRir)}
                inputMode="numeric"
                done={set.done}
                onChange={(rir) => onChange(index, { rir })}
              />

              <div className="text-faint text-center font-mono text-[10px] leading-tight">
                {ghost ? `${ghost.weight}×${ghost.reps}` : '—'}
              </div>

              <TickFeedback done={set.done}>
                <button
                  type="button"
                  aria-label={set.done ? `Undo set ${index + 1}` : `Complete set ${index + 1}`}
                  aria-pressed={set.done}
                  onClick={() => (set.done ? onUndo(index) : onComplete(index))}
                  className={`h-9 w-full rounded-md border text-[13px] ${
                    set.done
                      ? 'bg-signal border-signal text-signal-ink'
                      : 'bg-raise border-line text-faint'
                  }`}
                >
                  {set.done ? '✓' : '○'}
                </button>
              </TickFeedback>
            </div>
            {otherLift ? (
              <p className="text-dim pb-1 pl-6 text-[10.5px] leading-[1.4]">{otherLift}</p>
            ) : null}
            {refusal ? (
              <p className="text-warn pb-1 text-[10.5px] leading-[1.4]" role="status">
                {refusal}
              </p>
            ) : null}
          </div>
        )
      })}
    </div>
  )
}

function NumberField({
  label,
  value,
  placeholder,
  inputMode,
  done,
  onChange,
}: {
  label: string
  value: string
  placeholder: string
  inputMode: 'decimal' | 'numeric'
  done: boolean
  onChange: (value: string) => void
}) {
  return (
    <input
      aria-label={label}
      inputMode={inputMode}
      value={value}
      placeholder={placeholder}
      onChange={(event) => onChange(event.target.value)}
      className={`w-full rounded-md border px-1 py-2 text-center font-mono text-sm tabular-nums ${
        done
          ? 'text-dim border-transparent bg-transparent'
          : 'bg-raise border-line text-bone placeholder:text-faint'
      }`}
    />
  )
}
