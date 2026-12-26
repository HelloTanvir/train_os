'use client'

import { useEffect } from 'react'
import { forgetPages } from '@/lib/offline/copies'
import { useIsOfflineCopy, useOfflineCopy } from '@/lib/offline/use-offline-copy'

/** Keeps Today for when there is no signal, and says so when that is what is being shown. */
export function TodayOffline({ openSessionId }: { openSessionId?: string | undefined }) {
  useOfflineCopy(openSessionId)
  const isCopy = useIsOfflineCopy()

  return (
    <p className="text-warn text-[11px] leading-[1.5] not-empty:mt-3" role="status">
      {isCopy && 'No signal. This is the copy saved on your phone; it updates when signal returns.'}
    </p>
  )
}

/** Signing out, an expired login and a blocked account all end at the sign-in page. */
export function ForgetOfflineCopies() {
  useEffect(() => void forgetPages(), [])
  return null
}
