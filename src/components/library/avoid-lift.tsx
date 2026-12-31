'use client'

import { useState } from 'react'
import { Button } from '@/components/ledger/button'
import { Card } from '@/components/ledger/card'
import { ConfirmButton } from '@/components/ledger/confirm-button'
import { allowLiftAction, avoidLiftAction } from '@/lib/program/lift-actions'

/** For a lift the user will not do, whatever the reason. One that hurts is told after a workout. */
export function AvoidLift({
  exerciseId,
  name,
  isAvoided,
}: {
  exerciseId: string
  name: string
  isAvoided: boolean
}) {
  const [avoided, setAvoided] = useState(isAvoided)
  const [message, setMessage] = useState<string | null>(null)

  if (!avoided) {
    return (
      <ConfirmButton
        label="Never give me this lift"
        confirmLabel="Never give me this"
        keepLabel="Keep it"
        onConfirm={async () => {
          const { planChange } = await avoidLiftAction(exerciseId)
          setMessage(planChange)
          setAvoided(true)
        }}
      >
        Plans and swaps leave {name} out from now on. If it is in your current plan, a similar lift
        takes its place. What you have logged stays, and you can allow it again.
      </ConfirmButton>
    )
  }

  return (
    <Card>
      <p className="mb-3 text-[12.5px] leading-[1.55]" role="status">
        Ledger never gives you this lift. {message}
      </p>
      <AllowLift exerciseId={exerciseId} name={name} onAllowed={() => setAvoided(false)} />
    </Card>
  )
}

export function AllowLift({
  exerciseId,
  name,
  onAllowed,
}: {
  exerciseId: string
  name: string
  onAllowed?: () => void
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const allow = async () => {
    setBusy(true)
    setError(null)
    try {
      await allowLiftAction(exerciseId)
      onAllowed?.()
    } catch {
      setError('That did not work. Check your signal and try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <Button
        variant="ghost"
        size="sm"
        className="w-auto flex-none"
        aria-label={`Allow ${name} again`}
        disabled={busy}
        onClick={() => void allow()}
      >
        Allow again
      </Button>
      <p className="text-warn mt-1 text-[12px] empty:hidden" role="alert">
        {error}
      </p>
    </>
  )
}
