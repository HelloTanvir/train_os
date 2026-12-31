'use client'

import { useState, useTransition } from 'react'
import { Button } from '@/components/ledger/button'
import { Card, CardLabel } from '@/components/ledger/card'
import { TextInput } from '@/components/ledger/field'
import type { BodyWeightEntry } from '@/lib/db/body-weight'
import { deleteBodyWeightAction, saveBodyWeightAction } from '@/lib/insights/body-weight-actions'
import { bodyWeightSchema } from '@/lib/validation/body-weight'
import type { Unit } from '@/lib/validation/domain'

const NO_SIGNAL = 'Not saved. Check your signal and try again.'

/** Today where the phone is, as YYYY-MM-DD. */
function today(): string {
  const now = new Date()
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

const dayLabel = (date: string) =>
  new Date(date).toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  })

/** Body weight, for whoever wants it counted in pull-ups and dips. Never asked for. */
export function BodyWeight({ entries, unit }: { entries: readonly BodyWeightEntry[]; unit: Unit }) {
  const [typed, setTyped] = useState('')
  const [message, setMessage] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const unitLabel = unit.toLowerCase()

  const save = () => {
    const entry = bodyWeightSchema.safeParse({
      date: today(),
      weight: typed.trim() === '' ? undefined : Number(typed.replace(',', '.')),
    })
    if (!entry.success) {
      setMessage(`Type your weight in ${unitLabel}.`)
      return
    }
    startTransition(async () => {
      try {
        await saveBodyWeightAction(entry.data)
        setTyped('')
        setMessage(null)
      } catch {
        setMessage(NO_SIGNAL)
      }
    })
  }

  const remove = (id: string) =>
    startTransition(async () => {
      try {
        await deleteBodyWeightAction(id)
        setMessage(null)
      } catch {
        setMessage(NO_SIGNAL)
      }
    })

  return (
    <Card>
      <CardLabel>Body weight</CardLabel>
      <p className="text-dim mt-1.5 text-[12px] leading-[1.5]">
        Counts in your strength on pull-ups and dips. Update it when it changes.
      </p>
      <form
        className="mt-3 flex gap-2"
        onSubmit={(event) => {
          event.preventDefault()
          save()
        }}
      >
        <TextInput
          aria-label={`Body weight today, ${unitLabel}`}
          inputMode="decimal"
          autoComplete="off"
          placeholder={entries[0] ? `${entries[0].weight} ${unitLabel}` : unitLabel}
          value={typed}
          onChange={(event) => setTyped(event.target.value)}
        />
        <Button type="submit" variant="ghost" disabled={pending} className="w-auto flex-none px-6">
          Save
        </Button>
      </form>
      <p className="text-warn mt-2 text-[12px] leading-[1.5] empty:hidden" role="status">
        {message}
      </p>
      {entries.length > 0 && (
        <ul className="mt-2">
          {entries.map(({ id, date, weight }) => (
            <li
              key={id}
              className="border-line flex items-center justify-between border-b text-[13px] last:border-b-0"
            >
              <span>
                <b className="font-mono tabular-nums">
                  {weight} {unitLabel}
                </b>{' '}
                <span className="text-dim">{dayLabel(date)}</span>
              </span>
              <button
                type="button"
                disabled={pending}
                onClick={() => remove(id)}
                aria-label={`Remove ${weight} ${unitLabel}, ${dayLabel(date)}`}
                className="text-dim min-h-11 pl-4 text-[12px] underline"
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
