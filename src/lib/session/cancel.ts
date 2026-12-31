import { forgetPage, forgetPages } from '@/lib/offline/copies'
import { cancelSessionAction, startOverAction } from './actions'
import { clearSession } from './queue'
import { sendSets } from './send'
import { forgetNextSession, forgetWaiting, readWaiting, readWaitingSession } from './waiting'

/** A gym's signal often hangs rather than failing. */
const PATIENCE_MS = 4000

export type CancelOutcome =
  | { status: 'cancelled' }
  /** Only this phone knew of the workout, and there is no signal to ask for a fresh Today with. */
  | { status: 'dropped here' }
  | { status: 'failed'; reason: string }

/**
 * Cancels the open workout, here and on the server.
 *
 * With no signal, only one the server has not heard of can be cancelled. Anything else would still
 * be open on the server, and it would come back.
 */
export async function cancelWorkout(sessionId: string): Promise<CancelOutcome> {
  const answer = await Promise.race([askServer(sessionId), outOfPatience()])
  if (answer?.error) return { status: 'failed', reason: answer.error }

  const unsent = (await readWaitingSession(sessionId))?.start
  if (!answer && !unsent) {
    return {
      status: 'failed',
      reason: 'No signal. Your sets are safe, and you can cancel once there is signal.',
    }
  }

  await forgetOnPhone(sessionId)
  if (!answer) return { status: 'dropped here' }
  await forgetNextSession()
  await forgetPage(`/session/${sessionId}`)
  return { status: 'cancelled' }
}

async function askServer(sessionId: string) {
  try {
    // A start still on its way would create the workout again just after it was cancelled.
    if ((await readWaitingSession(sessionId))?.start) await sendSets(sessionId)
    return await cancelSessionAction(sessionId)
  } catch {
    return null
  }
}

const outOfPatience = () => new Promise<null>((resolve) => setTimeout(resolve, PATIENCE_MS, null))

/** Deletes all training, and what this phone holds of it. Rejects when the server does not answer. */
export async function startOver(userId: string): Promise<void> {
  await startOverAction()
  for (const { sessionId } of await readWaiting(userId)) await forgetOnPhone(sessionId)
  await forgetNextSession()
  await forgetPages()
}

async function forgetOnPhone(sessionId: string): Promise<void> {
  await forgetWaiting(sessionId, 'start')
  await forgetWaiting(sessionId, 'finish')
  await clearSession(sessionId)
}
