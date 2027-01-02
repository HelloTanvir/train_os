'use client'

import type * as React from 'react'
import { canChoosePlan, daysOffered, PLANS } from '@/lib/program/plans'
import { hasBackToBackDays, shortWeekday, WEEKDAYS } from '@/lib/program/training-days'
import { planSchema, type Experience, type Plan } from '@/lib/validation/domain'

const OPTION =
  'bg-raise border-line text-dim cursor-pointer rounded-lg border px-2 py-2.5 text-center font-mono text-[12.5px] peer-checked:border-signal peer-checked:text-signal peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-signal peer-disabled:opacity-30'

const PILL =
  'bg-raise border-line text-dim cursor-pointer rounded-full border px-2.5 py-1.5 text-[11px] peer-checked:border-signal peer-checked:text-signal peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-signal peer-disabled:opacity-30'

/**
 * Real radios and checkboxes under the styling, not divs with click handlers.
 *
 * Keeps arrow-key navigation, the label association and the form submission that a native
 * control gives for free, all of which have to be rebuilt by hand the moment a div is used
 * instead — and rebuilt wrong more often than not.
 */
export function SegmentedField<T extends string | number>({
  legend,
  name,
  options,
  value,
  onChange,
  format = String,
  hint,
}: {
  legend: string
  name: string
  options: readonly T[]
  value: T
  onChange: (value: T) => void
  format?: (value: T) => string
  hint?: React.ReactNode
}) {
  return (
    <fieldset className="mb-3.5">
      <legend className="text-faint mb-1.5 text-[11px]">{legend}</legend>
      <div className="flex gap-1.5">
        {options.map((option) => (
          <label key={String(option)} className="relative flex-1">
            <input
              type="radio"
              name={name}
              value={String(option)}
              checked={value === option}
              onChange={() => onChange(option)}
              className="peer sr-only"
            />
            <span className={`${OPTION} flex h-full items-center justify-center`}>
              {format(option)}
            </span>
          </label>
        ))}
      </div>
      {hint && <p className="text-dim mt-1.5 text-[11.5px] leading-[1.5]">{hint}</p>}
    </fieldset>
  )
}

/** The ready-made plans, one under the other. Each says what it is for and how many days it takes. */
export function PlanField({
  value,
  experience,
  onChange,
}: {
  value: Plan
  experience: Experience
  onChange: (plan: Plan) => void
}) {
  return (
    <fieldset className="mt-3">
      <legend className="sr-only">Plan</legend>
      <div className="space-y-1.5">
        {planSchema.options.map((plan) => {
          const { name, summary } = PLANS[plan]
          const days = daysOffered(plan)
          const isOpen = canChoosePlan(plan, experience)
          return (
            <label key={plan} className="relative block">
              <input
                type="radio"
                name="plan"
                value={plan}
                checked={value === plan}
                disabled={!isOpen}
                onChange={() => onChange(plan)}
                className="peer sr-only"
              />
              <span className="bg-raise border-line peer-checked:border-signal peer-focus-visible:outline-signal peer-checked:[&_b]:text-signal block cursor-pointer rounded-lg border p-3 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-disabled:cursor-default">
                <span className="flex items-baseline justify-between gap-2">
                  <b className={`text-[13.5px] font-bold ${isOpen ? '' : 'text-dim'}`}>{name}</b>
                  <span className="text-dim flex-none font-mono text-[11px]">
                    {days.length > 1 ? `${days[0]} to ${days.at(-1)}` : days[0]} days
                  </span>
                </span>
                <span className="text-dim mt-1 block text-[11.5px] leading-[1.5]">
                  {isOpen
                    ? summary
                    : 'For after your first 6 months. Balanced suits you better now.'}
                </span>
              </span>
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}

export function PillField<T extends string>({
  legend,
  name,
  options,
  selected,
  onToggle,
  format,
  isDisabled,
  hint,
}: {
  legend: string
  name: string
  options: readonly T[]
  selected: readonly T[]
  onToggle: (value: T) => void
  format: (value: T) => string
  isDisabled?: (value: T) => boolean
  hint?: React.ReactNode
}) {
  return (
    <fieldset className="mb-3.5">
      <legend className="text-faint mb-1.5 text-[11px]">{legend}</legend>
      <div className="flex flex-wrap gap-1.5">
        {options.map((option) => (
          <label key={option} className="relative">
            <input
              type="checkbox"
              name={name}
              value={option}
              checked={selected.includes(option)}
              disabled={isDisabled?.(option) ?? false}
              onChange={() => onToggle(option)}
              className="peer sr-only"
            />
            <span className={`${PILL} block`}>{format(option)}</span>
          </label>
        ))}
      </div>
      {hint}
    </fieldset>
  )
}

/**
 * Which weekdays, for a week of `count` of them. All or none: with fewer picked than there are
 * workouts, nobody could say when the rest are due.
 */
export function WeekdayField({
  legend,
  count,
  selected,
  onChange,
}: {
  legend: string
  count: number
  selected: readonly number[]
  onChange: (days: number[]) => void
}) {
  const left = count - selected.length
  const toggle = (day: number) =>
    onChange(
      selected.includes(day) ? selected.filter((entry) => entry !== day) : [...selected, day],
    )

  return (
    <fieldset className="mb-3.5">
      <legend className="text-faint mb-1.5 text-[11px]">{legend}</legend>
      <div className="grid grid-cols-7 gap-1">
        {WEEKDAYS.map((day) => (
          <label key={day} className="relative">
            <input
              type="checkbox"
              name="trainingDays"
              value={day}
              checked={selected.includes(day)}
              disabled={left <= 0 && !selected.includes(day)}
              onChange={() => toggle(day)}
              className="peer sr-only"
            />
            <span className={`${OPTION} block px-0`}>{shortWeekday(day)}</span>
          </label>
        ))}
      </div>
      <p className="text-dim mt-1.5 text-[11.5px] leading-[1.5]" role="status">
        {weekdayHint(count, selected)}
      </p>
    </fieldset>
  )
}

function weekdayHint(count: number, selected: readonly number[]): string {
  const left = count - selected.length
  if (selected.length === 0) return 'Leave these empty to train whenever it suits you.'
  if (left > 0) return `Pick ${left} more, or none.`
  // Up to three days every workout is full body, so neighbours train the same muscles.
  if (count <= 3 && hasBackToBackDays(selected)) {
    return 'Two of these are back to back, and each workout trains your whole body. A day between them gives you longer to recover.'
  }
  return 'If you miss one, that workout is simply next.'
}
