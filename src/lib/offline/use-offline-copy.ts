'use client'

import { useEffect, useRef, useSyncExternalStore, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { isOfflineCopy, keepPages, markRefreshed, onCopyRefreshed } from './copies'

const PROBE_MS = 5000

/** Whether this screen came off the phone and is still waiting for the server's version. */
export function useIsOfflineCopy(): boolean {
  return useSyncExternalStore(onCopyRefreshed, isOfflineCopy, () => false)
}

/**
 * Keeps Today and one session on the phone, and brings a copy up to date in place once there is
 * signal. In place rather than by reloading, because a reload would end the rest timer.
 */
export function useOfflineCopy(
  session: string | null | undefined,
  beforeRefresh?: () => Promise<void>,
): void {
  const router = useRouter()
  const isCopy = useIsOfflineCopy()
  const [refreshing, startTransition] = useTransition()
  const asked = useRef(false)

  useEffect(() => {
    // The service worker would serve yesterday's scripts to someone editing them.
    if (process.env.NODE_ENV !== 'production' || isCopy || session === undefined) return
    // Browsers without one, or refusing it, simply do not open offline.
    navigator.serviceWorker?.register('/sw.js').catch(() => undefined)
    void keepPages(session ? ['/today', session] : ['/today'])
  }, [isCopy, session])

  useEffect(() => {
    if (!isCopy) return
    let probing = false

    const probe = async () => {
      if (probing || asked.current) return
      probing = true
      try {
        // A static file, so this costs the server nothing. Asking for the page itself while
        // offline would make Next fall back to a full reload.
        await fetch('/sw.js', {
          method: 'HEAD',
          cache: 'no-store',
          signal: AbortSignal.timeout(PROBE_MS),
        })
        await beforeRefresh?.()
        asked.current = true
        startTransition(() => router.refresh())
      } catch {
        // Still no signal.
      } finally {
        probing = false
      }
    }

    const timer = setInterval(() => void probe(), PROBE_MS)
    const onOnline = () => void probe()
    window.addEventListener('online', onOnline)
    return () => {
      clearInterval(timer)
      window.removeEventListener('online', onOnline)
    }
  }, [beforeRefresh, isCopy, router])

  useEffect(() => {
    if (!asked.current || refreshing) return
    asked.current = false
    markRefreshed()
  }, [refreshing])
}
