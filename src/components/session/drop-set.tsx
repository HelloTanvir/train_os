'use client'

import { useId, type Ref } from 'react'
import { Button } from '@/components/ledger/button'
import { TickFeedback } from '@/components/ledger/tick-feedback'
import { Stepper } from '@/components/session/set-entry'
import { MAX_DROPS } from '@/lib/program/drop-sets'
import type { LoggedSet, SlotInput } from '@/lib/session/use-session-log'
import { stepLoad } from '@/lib/training/load'
import type { Unit } from '@/lib/validation/domain'

/** A lighter weight after a hard set rarely goes further, and one tap has to cover it. */
const REPS = Array.from({ length: 12 }, (_, index) => index + 1)

/**
 * The lighter set straight after a lift's last one. The reps are the question, because the effort
 * is already decided, so that tap is what logs it.
 */
export function DropSet({
  slot,
  drops,
  suggested,
  unit,
  refusal,
  logRef,
  onChange,
  onComplete,
  onUndo,
  onSkip,
  onAddSecond,
}: {
  slot: SlotInput & { name: string }
  drops: readonly LoggedSet[]
  /** The weight to go down to. Null while there is no drop to do. */
  suggested: number | null
  unit: Unit
  refusal: string | undefined
  logRef: Ref<HTMLDivElement>
  onChange: (weight: string) => void
  onComplete: (reps: number) => void
  onUndo: (index: number) => void
  onSkip: () => void
  onAddSecond: () => void
}) {
  const questionId = useId()
  const current = drops.find((set) => !set.done)
  const unitName = unit.toLowerCase()

  return (
    <div>
      {drops.some((set) => set.done) && (
        <ul className="mb-3 flex flex-wrap gap-1.5">
          {drops.map(
            (set, index) =>
              set.done && (
                <li key={set.clientId}>
                  <TickFeedback done>
                    <button
                      type="button"
                      aria-label={`Change drop set, ${set.weight} ${unitName} × ${set.reps}`}
                      onClick={() => onUndo(index)}
                      className="border-line bg-raise min-h-11 rounded-lg border px-3 text-left font-mono text-[13px] tabular-nums"
                    >
                      <span className="text-signal mr-1.5">✓</span>
                      <span className="text-dim mr-1.5 font-sans">drop</span>
                      {set.weight} × {set.reps}
                    </button>
                  </TickFeedback>
                </li>
              ),
          )}
        </ul>
      )}
      {current && suggested !== null && (
        <div>
          <p className="text-[14.5px] font-bold">Drop set</p>
          <p className="text-dim mt-1 mb-3 text-[12.5px] leading-[1.45]">
            No rest. Go lighter and keep going until you could not do another good rep.
          </p>
          <Stepper
            caption={`Weight, ${unitName}`}
            label={`${slot.name} drop set weight`}
            value={current.weight}
            suggested={suggested}
            inputMode="decimal"
            onChange={onChange}
            onStep={(direction) => {
              const from = Number(current.weight || suggested)
              if (Number.isFinite(from)) onChange(String(stepLoad(from, direction, slot)))
            }}
          />
          {refusal ? (
            <p className="text-warn mt-3 text-[12px] leading-[1.4]" role="status">
              {refusal}
            </p>
          ) : null}
          <div ref={logRef} role="group" aria-labelledby={questionId} className="mt-4 scroll-mb-18">
            <p id={questionId} className="mb-2 text-[13.5px] leading-[1.4] font-semibold">
              How many reps did you get?
            </p>
            <div className="grid grid-cols-6 gap-1.5">
              {REPS.map((reps) => (
                <button
                  key={reps}
                  type="button"
                  onClick={() => onComplete(reps)}
                  aria-label={`Log drop set, ${reps === REPS.length ? `${reps} or more` : reps} ${reps === 1 ? 'rep' : 'reps'}`}
                  className="bg-signal text-signal-ink min-h-12 rounded-lg font-mono text-lg font-bold"
                >
                  {reps === REPS.length ? `${reps}+` : reps}
                </button>
              ))}
            </div>
          </div>
          <div className="mt-2.5 flex gap-2">
            <Button variant="quiet" size="chip" className="min-h-11 text-[12.5px]" onClick={onSkip}>
              {drops.some((set) => set.done) ? 'Stop here' : 'Skip drop set'}
            </Button>
            {drops.length < MAX_DROPS && (
              <Button
                variant="quiet"
                size="chip"
                className="min-h-11 text-[12.5px]"
                onClick={onAddSecond}
              >
                Do two drops
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
