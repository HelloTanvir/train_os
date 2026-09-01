'use client'

import { useEffect } from 'react'
import { Button } from '@/components/ledger/button'
import { Card, CardLabel } from '@/components/ledger/card'

/**
 * The app's error boundary.
 *
 * Says what happened in plain language and offers the one thing that usually works, rather
 * than showing a stack trace to someone standing in a gym. The digest is included because it
 * is the only handle the server logs share with this screen.
 */
export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    console.error(error)
  }, [error])

  return (
    <div className="pt-6">
      <Card>
        <CardLabel>Something broke</CardLabel>
        <p className="text-dim mt-1.5 mb-3.5 text-[12.5px] leading-[1.55]">
          That screen did not load. Nothing you logged is lost — sets are written to this device
          before they are sent anywhere.
        </p>
        <Button onClick={reset}>Try again</Button>
        {error.digest && (
          <p className="text-faint mt-2 font-mono text-[10px]">Reference {error.digest}</p>
        )}
      </Card>
    </div>
  )
}
