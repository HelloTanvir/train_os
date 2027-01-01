'use client'

import { useState, useTransition } from 'react'
import { Button } from '@/components/ledger/button'
import { Field } from '@/components/ledger/field'
import { PillField } from '@/components/program/choice-controls'
import { deleteGymWeightsAction, saveGymWeightsAction } from '@/lib/auth/settings-actions'
import { PLATES } from '@/lib/training/plates'
import type { Unit } from '@/lib/validation/domain'
import { dumbbellRange, gymWeightsSchema, type GymWeights } from '@/lib/validation/gym'

const NO_SIGNAL = 'Not saved. Check your signal and try again.'
const BLANK = { from: '', to: '', every: '' }

const toNumber = (typed: string) => Number(typed.replace(',', '.'))

/** The dumbbells the three boxes ask for, or null when they do not make sense. One weight is enough. */
function typedDumbbells({ from, to, every }: typeof BLANK): number[] | null {
  return dumbbellRange(toNumber(from), toNumber(to.trim() || from), toNumber(every))
}

/** What the user's gym has, so that Ledger only suggests weights they can pick up or load. */
export function GymWeightsForm({ saved, unit }: { saved: GymWeights | null; unit: Unit }) {
  const [dumbbells, setDumbbells] = useState<readonly number[]>(saved?.dumbbells ?? [])
  const [plates, setPlates] = useState<readonly number[]>(saved?.plates ?? PLATES[unit])
  const [range, setRange] = useState(BLANK)
  const [message, setMessage] = useState<{ text: string; isProblem: boolean } | null>(null)
  const [pending, startTransition] = useTransition()
  const unitLabel = unit.toLowerCase()

  const problem = (text: string) => setMessage({ text, isProblem: true })

  /** The list with what is typed added to it. Null, with the reason on screen, when it cannot be. */
  const withTyped = (): number[] | null => {
    if (Object.values(range).every((typed) => typed.trim() === '')) return [...dumbbells]
    const added = typedDumbbells(range)
    if (!added) {
      problem('Check the dumbbells: a lightest, a heaviest, and the step between them.')
      return null
    }
    return [...new Set([...dumbbells, ...added])].sort((a, b) => a - b)
  }

  const add = () => {
    const next = withTyped()
    if (!next) return
    setDumbbells(next)
    setRange(BLANK)
    setMessage(null)
  }

  const save = () => {
    const next = withTyped()
    if (!next) return
    if (plates.length === 0) {
      problem('Keep at least one plate size.')
      return
    }
    const weights = gymWeightsSchema(unit).safeParse({ dumbbells: next, plates })
    if (!weights.success) {
      problem('That is more dumbbells than Ledger can keep. Take some out.')
      return
    }
    startTransition(async () => {
      try {
        await saveGymWeightsAction(unit, weights.data)
        setDumbbells(weights.data.dumbbells)
        setRange(BLANK)
        setMessage({ text: 'Saved. Your next workout uses these.', isProblem: false })
      } catch {
        problem(NO_SIGNAL)
      }
    })
  }

  const forget = () =>
    startTransition(async () => {
      try {
        await deleteGymWeightsAction(unit)
        setDumbbells([])
        setPlates(PLATES[unit])
        setRange(BLANK)
        setMessage({ text: 'Back to the usual steps.', isProblem: false })
      } catch {
        problem(NO_SIGNAL)
      }
    })

  return (
    <form
      className="mt-2"
      onSubmit={(event) => {
        event.preventDefault()
        save()
      }}
    >
      <p className="text-dim mb-4 text-[12px] leading-[1.5]">
        Ledger then only suggests weights you can pick up or load. Until you save this, it assumes
        dumbbells every {unit === 'KG' ? '2.5 kg' : '5 lb'} and every usual plate.
      </p>

      <fieldset>
        <legend className="text-faint mb-2 text-[11px]">Add dumbbells, in {unitLabel}</legend>
        <div className="grid grid-cols-3 gap-2">
          {(
            [
              ['from', 'Lightest'],
              ['to', 'Heaviest'],
              ['every', 'Step'],
            ] as const
          ).map(([name, label]) => (
            <Field
              key={name}
              id={`dumbbells-${name}`}
              label={label}
              inputMode="decimal"
              autoComplete="off"
              value={range[name]}
              onChange={(event) => setRange({ ...range, [name]: event.target.value })}
            />
          ))}
        </div>
        <Button variant="ghost" size="sm" onClick={add} disabled={pending}>
          Add these
        </Button>
      </fieldset>

      <p className="text-dim mt-3 mb-1.5 text-[11.5px] leading-[1.5]">
        {dumbbells.length > 0
          ? 'Tap one your gym does not have to take it out.'
          : 'No dumbbells listed yet. If the steps change higher up, add one range for each.'}
      </p>
      <ul className="mb-4 flex flex-wrap gap-1.5">
        {dumbbells.map((weight) => (
          <li key={weight}>
            <button
              type="button"
              aria-label={`Take out ${weight} ${unitLabel}`}
              onClick={() => {
                setDumbbells(dumbbells.filter((entry) => entry !== weight))
                setMessage(null)
              }}
              className="bg-raise border-line min-h-11 min-w-12 rounded-lg border px-2.5 font-mono text-[13px] tabular-nums"
            >
              {weight}
            </button>
          </li>
        ))}
      </ul>

      <PillField
        legend={`Plates, in ${unitLabel}. Tap off any size your gym does not have`}
        name="plates"
        options={PLATES[unit].map(String)}
        selected={plates.map(String)}
        onToggle={(size) => {
          const plate = Number(size)
          setPlates(
            plates.includes(plate) ? plates.filter((entry) => entry !== plate) : [...plates, plate],
          )
          setMessage(null)
        }}
        format={String}
      />

      <p
        className={`mb-2 min-h-[16px] text-[12px] leading-[1.5] ${message?.isProblem ? 'text-warn' : 'text-signal'}`}
        role="status"
      >
        {message?.text}
      </p>

      <div className="grid gap-2">
        <Button type="submit" disabled={pending}>
          {pending ? 'Saving' : 'Save'}
        </Button>
        {saved && (
          <Button variant="ghost" onClick={forget} disabled={pending}>
            Go back to the usual steps
          </Button>
        )}
      </div>
    </form>
  )
}
