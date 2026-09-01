'use client'

import { useActionState } from 'react'
import { Button } from '@/components/ledger/button'
import { SegmentedField } from '@/components/program/choice-controls'
import { setUnitPreferenceAction, type SettingsResult } from '@/lib/auth/settings-actions'
import { unitSchema, type Unit } from '@/lib/validation/domain'
import { useState } from 'react'

const INITIAL: SettingsResult = { error: null }

export function UnitForm({ current }: { current: Unit }) {
  const [unit, setUnit] = useState<Unit>(current)
  const [state, formAction, pending] = useActionState(setUnitPreferenceAction, INITIAL)

  return (
    <form action={formAction}>
      <SegmentedField
        legend="Weights are shown and logged in"
        name="unitPreference"
        options={unitSchema.options}
        value={unit}
        onChange={setUnit}
      />

      <p className="text-faint mb-3 text-[11px] leading-[1.5]">
        Nothing already logged is converted. A set records what was on the bar, and rewriting it
        would turn every past number into an approximation of itself.
      </p>

      <p className="text-warn mb-2 min-h-[16px] text-[11.5px]" role="status" aria-live="polite">
        {state.error}
      </p>

      <Button type="submit" disabled={pending || unit === current}>
        {pending ? 'Saving' : 'Save'}
      </Button>
    </form>
  )
}
