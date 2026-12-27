import 'server-only'
import { sendNotification, WebPushError } from 'web-push'
import { clientEnv } from '@/lib/env/client'
import { serverEnv } from '@/lib/env/server'

/**
 * Tells a locked phone that rest is over, which its own page cannot do: a locked phone stops it.
 *
 * Waiting rests are held in memory, one per user, because they last minutes and nothing else reads
 * them. That needs one long-running server, which is how Ledger is self-hosted. Restarting it
 * loses the alerts for rests under way and nothing more.
 */
const waiting = new Map<string, { restId: string; timer: NodeJS.Timeout }>()

/** The key a browser needs to subscribe, or null where this server cannot send notifications. */
export function restPushKey(): string | null {
  const { VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY } = serverEnv()
  return VAPID_PUBLIC_KEY && VAPID_PRIVATE_KEY ? VAPID_PUBLIC_KEY : null
}

/** Replaces whatever rest this user had waiting. */
export function scheduleRestPush(
  userId: string,
  { restId, seconds, endpoint }: { restId: string; seconds: number; endpoint: string },
): void {
  clearTimeout(waiting.get(userId)?.timer)
  const timer = setTimeout(() => {
    waiting.delete(userId)
    void send(endpoint)
  }, seconds * 1000)
  // A rest under way must not hold up a server that is shutting down.
  timer.unref()
  waiting.set(userId, { restId, timer })
}

/** Names the rest, because the next one's request can overtake this one. */
export function cancelRestPush(userId: string, restId: string): void {
  const rest = waiting.get(userId)
  if (rest?.restId !== restId) return
  clearTimeout(rest.timer)
  waiting.delete(userId)
}

async function send(endpoint: string): Promise<void> {
  const { VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY } = serverEnv()
  if (!VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY) return

  try {
    // No payload: the wording is in public/sw.js, so Apple or Google learn nothing but the time.
    await sendNotification({ endpoint, keys: { p256dh: '', auth: '' } }, null, {
      vapidDetails: {
        subject: clientEnv().NEXT_PUBLIC_SITE_URL,
        publicKey: VAPID_PUBLIC_KEY,
        privateKey: VAPID_PRIVATE_KEY,
      },
      // A phone that was out of reach for longer than this is told nothing, rather than too late.
      TTL: 30,
      urgency: 'high',
      timeout: 10_000,
    })
  } catch (error) {
    // The address itself is left out: anyone holding it could be guessed at from the logs.
    const status = error instanceof WebPushError ? error.statusCode : String(error)
    console.error(`Rest alert was not delivered: ${status}`)
  }
}
