'use client'

import { useState } from 'react'
import { Button } from '@/components/ledger/button'
import type { RememberedLift } from '@/lib/db/programs'
import { formatDate } from '@/lib/format'
import { PAINFUL_LIFT_WEEKS } from '@/lib/program/autoregulation'
import { clearPainfulLiftAction } from '@/lib/program/actions'

/** The lifts Ledger is avoiding because the user said they hurt, and the way to stop avoiding one. */
export function PainfulLifts({ lifts }: { lifts: RememberedLift[] }) {
  const [askingId, setAskingId] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const clear = async ({ id, name }: RememberedLift) => {
    setBusy(true)
    setMessage(null)
    try {
      await clearPainfulLiftAction(id)
      setAskingId(null)
      setMessage(`${name} can be picked again.`)
    } catch {
      setMessage('That did not work. Check your signal and try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <p className="text-dim mt-2 text-[12px] leading-[1.5]">
        {lifts.length > 0
          ? `New blocks and swaps avoid these for ${PAINFUL_LIFT_WEEKS} weeks. If one feels fine again, you can clear it sooner.`
          : `None. When you say which lift hurt after a workout, new blocks and swaps avoid it for ${PAINFUL_LIFT_WEEKS} weeks, and you can clear it here sooner.`}
      </p>
      <p className="text-signal my-2 min-h-[16px] text-[11.5px]" role="status">
        {message}
      </p>

      {lifts.length > 0 && (
        <ul>
          {lifts.map((lift) => (
            <li key={lift.id} className="border-line border-b py-2.5 last:border-b-0">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-[12.5px] font-semibold">{lift.name}</p>
                  <p className="text-dim mt-0.5 text-[11px]">
                    Hurt {formatDate(lift.hurtAt)} · avoided until {formatDate(lift.avoidedUntil)}
                  </p>
                </div>
                {askingId !== lift.id && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="w-auto flex-none"
                    aria-label={`Clear ${lift.name}`}
                    disabled={busy}
                    onClick={() => setAskingId(lift.id)}
                  >
                    Clear
                  </Button>
                )}
              </div>
              {askingId === lift.id && (
                <div className="mt-2.5 grid gap-2">
                  <p className="text-dim text-[12px] leading-[1.5]">
                    Only clear it if it no longer hurts. New blocks and swaps can pick it again.
                    Your current block stays as it is.
                  </p>
                  <Button autoFocus onClick={() => void clear(lift)} disabled={busy}>
                    It feels fine now
                  </Button>
                  <Button variant="ghost" onClick={() => setAskingId(null)} disabled={busy}>
                    Keep avoiding it
                  </Button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
