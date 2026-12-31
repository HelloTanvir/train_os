'use client'

import type * as React from 'react'
import { useState } from 'react'
import { Button } from './button'

const FAILED = 'That did not work. Check your signal and try again.'

/** A button for something that cannot be undone: it says what will go, then asks again. */
export function ConfirmButton({
  label,
  confirmLabel,
  keepLabel,
  children,
  onConfirm,
}: {
  label: string
  confirmLabel: string
  keepLabel: string
  /** What will happen. */
  children: React.ReactNode
  /** Resolves with why it did not work, or with nothing. */
  onConfirm: () => Promise<string | void>
}) {
  const [asking, setAsking] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const confirm = async () => {
    setBusy(true)
    setError(null)
    try {
      setError((await onConfirm()) ?? null)
    } catch {
      setError(FAILED)
    } finally {
      setBusy(false)
    }
  }

  if (!asking) {
    return (
      <Button variant="ghost" onClick={() => setAsking(true)}>
        {label}
      </Button>
    )
  }

  return (
    <div className="grid gap-2">
      <div className="text-dim text-[12.5px] leading-[1.55]">{children}</div>
      <p className="text-warn text-[12px] leading-[1.5] empty:hidden" role="alert">
        {error}
      </p>
      <Button variant="danger" onClick={() => void confirm()} disabled={busy}>
        {confirmLabel}
      </Button>
      <Button autoFocus variant="ghost" onClick={() => setAsking(false)} disabled={busy}>
        {keepLabel}
      </Button>
    </div>
  )
}
