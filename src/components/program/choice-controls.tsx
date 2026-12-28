'use client'

import type * as React from 'react'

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
}: {
  legend: string
  name: string
  options: readonly T[]
  value: T
  onChange: (value: T) => void
  format?: (value: T) => string
}) {
  return (
    <fieldset className="mb-3.5">
      <legend className="text-faint mb-1.5 text-[11px]">{legend}</legend>
      <div className="flex gap-1.5">
        {options.map((option) => (
          <label key={String(option)} className="flex-1">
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
          <label key={option}>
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
