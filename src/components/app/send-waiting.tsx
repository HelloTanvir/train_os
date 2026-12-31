'use client'

import { useEffect } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { sendNotes } from '@/lib/session/notes'
import { sendFinish } from '@/lib/session/send'
import { RETRY_MS } from '@/lib/session/use-set-sync'
import { useWaiting } from '@/lib/session/use-waiting'

/** Sends workouts and notes finished with no signal, from whichever screen is open when it returns. */
export function SendWaiting({ userId }: { userId: string }) {
  const router = useRouter()
  const pathname = usePathname()
  const waiting = useWaiting(userId)

  useEffect(() => {
    const finished = waiting?.filter((workout) => workout.finish) ?? []
    if (finished.length === 0) return

    const send = async () => {
      for (const { sessionId, finish } of finished) {
        if (!finish) continue
        const outcome = await sendFinish(sessionId, finish)
        if (outcome.status === 'failed') return
        if (outcome.status === 'refused') toast.error(`Workout not saved. ${outcome.reason}`)
        // Every other screen is rendered fresh when it is next opened.
        if (pathname === '/today') router.refresh()
        else if (outcome.status === 'sent' && pathname === `/session/${sessionId}`) {
          router.replace('/today')
        }
      }
    }

    const onOnline = () => void send()
    window.addEventListener('online', onOnline)
    const initial = setTimeout(() => void send(), 0)
    const timer = setInterval(() => void send(), RETRY_MS)
    return () => {
      window.removeEventListener('online', onOnline)
      clearTimeout(initial)
      clearInterval(timer)
    }
  }, [pathname, router, waiting])

  // Notes wait less urgently: once when the app opens, and whenever signal returns.
  useEffect(() => {
    const send = () => void sendNotes(userId).catch(() => undefined)
    send()
    window.addEventListener('online', send)
    return () => window.removeEventListener('online', send)
  }, [userId])

  return null
}
