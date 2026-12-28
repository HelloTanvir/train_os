'use client'

import { useEffect } from 'react'

/** Long enough for the cancellation to reach the server before the notification leaves it. */
const CANCEL_BEFORE_MS = 3000

/** This browser's subscription. It lives in the browser, so there is nothing to store. */
export async function restPushSubscription(): Promise<PushSubscription | null> {
  const registration = await navigator.serviceWorker?.getRegistration()
  return (await registration?.pushManager?.getSubscription()) ?? null
}

/** `keepalive` lets the request finish on a phone locked straight after the tap. */
export function requestRestPush(method: 'POST' | 'DELETE', body: object): Promise<Response> {
  return fetch('/api/rest-alert', {
    method,
    keepalive: true,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

/**
 * Has the server notify this phone when rest ends, unless Ledger is on screen by then and can
 * alert by itself. Pass null for no rest, or for a user who wants silence.
 *
 * It is asked for as soon as rest starts, since a phone being locked may not get another request
 * out. With no signal nothing arrives, and the timer on screen works as always.
 */
export function useRestPush(endsAt: number | null): void {
  useEffect(() => {
    if (endsAt === null) return

    const restId = crypto.randomUUID()
    let endpoint: string | null = null
    let asked = false
    let stopped = false

    const ask = () => {
      const seconds = (endsAt - Date.now()) / 1000
      if (!endpoint || seconds <= 0) return
      asked = true
      requestRestPush('POST', { restId, seconds, endpoint }).catch(() => undefined)
    }
    const cancel = () => {
      if (!asked) return
      asked = false
      requestRestPush('DELETE', { restId }).catch(() => undefined)
    }

    restPushSubscription()
      .then((subscription) => {
        if (stopped || !subscription) return
        endpoint = subscription.endpoint
        ask()
      })
      .catch(() => undefined)

    const beforeEnd = setTimeout(
      () => {
        if (!document.hidden) cancel()
      },
      Math.max(endsAt - Date.now() - CANCEL_BEFORE_MS, 0),
    )
    // Asked again on leaving: the first request may have found no signal, or been cancelled.
    const onVisibility = () => {
      if (document.hidden) ask()
    }
    document.addEventListener('visibilitychange', onVisibility)

    return () => {
      stopped = true
      clearTimeout(beforeEnd)
      document.removeEventListener('visibilitychange', onVisibility)
      cancel()
    }
  }, [endsAt])
}
