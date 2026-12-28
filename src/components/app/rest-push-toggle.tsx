'use client'

import { useEffect, useState } from 'react'
import { Button } from '@/components/ledger/button'
import { requestRestPush, restPushSubscription } from '@/lib/session/use-rest-push'

type State = 'checking' | 'unsupported' | 'needs-install' | 'off' | 'on'

const COPY: Record<State, string> = {
  checking: '',
  unsupported: 'This browser cannot receive notifications.',
  'needs-install':
    'On an iPhone or iPad this works from the home screen only. In Safari, tap Share, then Add to Home Screen, open Ledger from there and come back to this page.',
  off: 'Get a notification when rest ends and your phone is locked or you are in another app. It needs signal.',
  on: 'This phone is notified when rest ends and Ledger is not on screen. It needs signal.',
}

async function readState(): Promise<State> {
  if ('PushManager' in window && 'Notification' in window && 'serviceWorker' in navigator) {
    if (Notification.permission !== 'granted') return 'off'
    return (await restPushSubscription()) ? 'on' : 'off'
  }
  // iPads call themselves Macs. A real Mac has no touch screen.
  const { userAgent, maxTouchPoints } = navigator
  const isApplePhone =
    /iPhone|iPad/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1)
  return isApplePhone ? 'needs-install' : 'unsupported'
}

async function subscribe(publicKey: string): Promise<PushSubscription> {
  await navigator.serviceWorker.register('/sw.js')
  const { pushManager } = await navigator.serviceWorker.ready
  // One made with an older server key would be refused, and blocks making another.
  await (await pushManager.getSubscription())?.unsubscribe()
  return pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: publicKey })
}

/** Notifications on this phone. The browser holds the choice, so there is nothing to save. */
export function RestPushToggle({ publicKey }: { publicKey: string }) {
  const [state, setState] = useState<State>('checking')
  const [message, setMessage] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    readState().then(setState, () => setState('unsupported'))
  }, [])

  const turnOn = async () => {
    // First, and straight from the tap, or iPhones refuse to ask.
    if ((await Notification.requestPermission()) !== 'granted') {
      setMessage(
        'Notifications are blocked for Ledger. Allow them in your phone or browser settings.',
      )
      return
    }
    const { endpoint } = await subscribe(publicKey)
    const body = { restId: crypto.randomUUID(), seconds: 5, endpoint }
    const response = await requestRestPush('POST', body)
    setState('on')
    setMessage(
      response.ok
        ? 'A test is on its way. Lock your phone now and it should arrive in five seconds.'
        : 'This browser’s notifications are not supported.',
    )
  }

  const turnOff = async () => {
    await (await restPushSubscription())?.unsubscribe()
    setState('off')
    setMessage(null)
  }

  const change = async () => {
    setBusy(true)
    try {
      await (state === 'on' ? turnOff() : turnOn())
    } catch {
      setMessage('That did not work. Check your signal and try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <p className="text-dim mt-2 min-h-[36px] text-[12px] leading-[1.5]">{COPY[state]}</p>
      <p className="text-signal my-2 min-h-[16px] text-[11.5px]" role="status">
        {message}
      </p>
      {(state === 'on' || state === 'off') && (
        <Button variant={state === 'on' ? 'ghost' : 'primary'} onClick={change} disabled={busy}>
          {state === 'on' ? 'Turn off' : 'Turn on'}
        </Button>
      )}
    </>
  )
}
