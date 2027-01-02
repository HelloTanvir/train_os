'use client'

import { useId, useState, type Ref } from 'react'
import { Minus, Plus } from 'lucide-react'
import { TickFeedback } from '@/components/ledger/tick-feedback'
import {
  isOtherLift,
  previousSet,
  suggestedSet,
  type LoggedSet,
  type SlotInput,
} from '@/lib/session/use-session-log'
import { stepLoad } from '@/lib/training/load'
import type { Unit } from '@/lib/validation/domain'

/** Past five, "how many more" is a guess, and the answer is the same: too light. */
export const REPS_LEFT = [0, 1, 2, 3, 4, 5] as const

/**
 * Logging one lift, set by set.
 *
 * Every set is listed, with last time beside it, so what is done and what is left reads at a glance.
 * Only the next one can be typed into, because this is used standing up with one hand and a wet
 * thumb, and twenty rows of small fields left the right one to be found every time. The numbers to
 * attempt are already on screen, so the common case, doing what it says, is one tap: how many reps
 * were left. That tap is what logs the set, so an effort nobody gave is never stored.
 */
export function SetEntry({
  slot,
  sets,
  exerciseName,
  liftNames,
  unit,
  refusal,
  logRef,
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
  /** Why the last tap did not log the set. */
  refusal: string | undefined
  /** The buttons that log a set, so the screen can keep them in view. */
  logRef: Ref<HTMLDivElement>
  onChange: (index: number, patch: Partial<LoggedSet>) => void
  onComplete: (index: number, repsLeft: number) => void
  onUndo: (index: number) => void
}) {
  const next = sets.findIndex((set) => !set.done)
  const hasLast = slot.previous.length > 0
  const columns = hasLast
    ? 'grid-cols-[1.5rem_1fr_1.25fr_3.25rem]'
    : 'grid-cols-[1.5rem_1fr_3.25rem]'
  const unitName = unit.toLowerCase()

  // Only a set logged just now gets the pulse, not every done one each time the lift is opened.
  const [doneAtOpen] = useState(
    () => new Set(sets.filter((set) => set.done).map((set) => set.clientId)),
  )

  return (
    <div data-glide>
      <div aria-hidden className={`text-dim grid gap-x-2.5 pb-1.5 text-[11px] ${columns}`}>
        <span>Set</span>
        {hasLast && <span>Last time</span>}
        <span>Today, {unitName} × reps</span>
        <span className="text-right">Reps left</span>
      </div>
      <ol data-glide>
        {sets.map((set, index) => {
          if (index === next) {
            return (
              <li key={set.clientId} className="border-signal border-y py-3">
                <NextSet
                  {...{ slot, sets, set, index, exerciseName, unit, refusal, logRef }}
                  onChange={(patch) => onChange(index, patch)}
                  onComplete={(repsLeft) => onComplete(index, repsLeft)}
                />
              </li>
            )
          }

          // A set done before the slot was swapped keeps the name of the lift it was.
          const otherLift = isOtherLift(slot, set) && liftNames.get(set.exerciseId ?? '')
          const last = otherLift ? undefined : previousSet(slot, sets, index)
          const suggested = suggestedSet(slot, sets, index)
          const weight = set.weight || (suggested.weight ?? '–')
          const reps = set.reps || (suggested.reps ?? `${slot.repRangeLow}-${slot.repRangeHigh}`)
          const row = `border-line grid w-full items-center gap-x-2.5 border-t text-left font-mono text-[14px] tabular-nums ${columns}`
          const numbers = (
            <>
              <span className="text-dim">{index + 1}</span>
              {hasLast && (
                <span className="text-dim">{last ? `${last.weight} × ${last.reps}` : '–'}</span>
              )}
            </>
          )

          if (!set.done) {
            return (
              <li key={set.clientId} className={`text-dim min-h-10 ${row}`}>
                {numbers}
                <span>
                  {weight} × {reps}
                </span>
              </li>
            )
          }
          return (
            <li key={set.clientId}>
              <button
                type="button"
                aria-label={`Change set ${index + 1}, ${weight} ${unitName} × ${reps}, ${set.rir} left${otherLift ? `, ${otherLift}` : ''}`}
                onClick={() => onUndo(index)}
                className={`min-h-11 ${row}`}
              >
                {numbers}
                <span className="font-bold">
                  <TickFeedback done={!doneAtOpen.has(set.clientId)}>
                    <span className="text-signal mr-1.5">✓</span>
                  </TickFeedback>
                  {weight} × {reps}
                  {set.isPersonalRecord && (
                    <span className="text-signal ml-1.5 text-[10px] font-extrabold">PR</span>
                  )}
                  {otherLift && (
                    <span className="text-dim block pb-1 font-sans text-[10.5px] font-normal">
                      {otherLift}
                    </span>
                  )}
                </span>
                <span className="text-right">{set.rir}</span>
              </button>
            </li>
          )
        })}
      </ol>
      {sets.some((set) => set.done) && (
        <p className="text-faint mt-1.5 text-[11px]">Tap a done set to change it.</p>
      )}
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
  logRef,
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
  logRef: Ref<HTMLDivElement>
  onChange: (patch: Partial<LoggedSet>) => void
  onComplete: (repsLeft: number) => void
}) {
  const last = previousSet(slot, sets, index)
  // What to attempt today, not always what was done last time, so following it is one tap.
  const suggested = suggestedSet(slot, sets, index)
  const label = `${exerciseName} set ${index + 1}`
  const unitName = unit.toLowerCase()

  const stepWeight = (direction: 1 | -1) => {
    const from = Number(set.weight || suggested.weight || 0)
    if (!Number.isFinite(from)) return
    onChange({ weight: String(stepLoad(from, direction, slot)) })
  }
  const stepReps = (direction: 1 | -1) => {
    const from = Number(set.reps || suggested.reps)
    onChange({
      reps: String(from ? Math.max(from + direction, 1) : slot.repRangeLow),
    })
  }

  return (
    <div>
      <p className="mb-2.5 flex items-baseline justify-between gap-3">
        <span className="text-[14.5px] font-bold">
          Set {index + 1} of {sets.length}
        </span>
        {last && (
          <span className="text-dim text-[12.5px]">
            Last time{' '}
            <span className="font-mono tabular-nums">
              {last.weight} × {last.reps}
            </span>
          </span>
        )}
      </p>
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

      {refusal ? (
        <p className="text-warn mt-3 text-[12px] leading-[1.4]" role="status">
          {refusal}
        </p>
      ) : null}

      <LogSet
        ref={logRef}
        setNumber={index + 1}
        answered={set.rir === '' ? undefined : Number(set.rir)}
        onLog={onComplete}
      />
    </div>
  )
}

/** The question that ends a set. Answering it logs the set. */
function LogSet({
  ref,
  setNumber,
  answered,
  onLog,
}: {
  ref: Ref<HTMLDivElement>
  setNumber: number
  /** What was answered before, on a set being changed. Never a guess. */
  answered: number | undefined
  onLog: (repsLeft: number) => void
}) {
  const questionId = useId()

  return (
    <div
      ref={ref}
      role="group"
      aria-labelledby={questionId}
      // The rest bar's height, which covers this much of the bottom of the screen.
      className="mt-4 scroll-mb-29"
    >
      <p id={questionId} className="mb-2 text-[13.5px] leading-[1.4] font-semibold">
        How many reps were left? Tap to log.
      </p>
      <div className="grid grid-cols-6 gap-1.5">
        {REPS_LEFT.map((repsLeft) => {
          const isAnswer = answered !== undefined && Math.min(answered, 5) === repsLeft
          const text = repsLeft === 5 ? '5+' : String(repsLeft)
          return (
            <button
              key={repsLeft}
              type="button"
              aria-label={`Log set ${setNumber}, ${text} ${repsLeft === 1 ? 'rep' : 'reps'} left${isAnswer ? ', your last answer' : ''}`}
              onClick={() => onLog(repsLeft)}
              className={`bg-signal text-signal-ink min-h-14 rounded-lg font-mono text-xl font-bold ${
                isAnswer ? 'outline-bone outline-2 outline-offset-2' : ''
              }`}
            >
              {text}
            </button>
          )
        })}
      </div>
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
