import type { SetLogInput } from '@/lib/validation/session'
import { deleteSetAction, finishSessionAction, syncSetsAction } from './actions'
import { clearSession, isDeletion, readQueue, removeQueued } from './queue'
import { forgetWaiting, type WaitingWorkout } from './waiting'

/**
 * One send at a time per session, shared by everyone who asks for it. The open session and the
 * sender in the layout can both want the same workout sent, and two overlapping sends would read
 * the same queue. The writes are idempotent so that would be survivable, but sharing is cheaper
 * than relying on it.
 */
function shared<T>(running: Map<string, Promise<T>>, id: string, work: () => Promise<T>) {
  const current = running.get(id)
  if (current) return current
  const next = work().finally(() => running.delete(id))
  running.set(id, next)
  return next
}

/** `pending` when something was logged or undone while this was sending. */
export type SetsOutcome = 'synced' | 'pending' | 'failed'

const sendingSets = new Map<string, Promise<SetsOutcome>>()

/** Sends whatever the offline queue is holding for a session. */
export function sendSets(sessionId: string): Promise<SetsOutcome> {
  return shared(sendingSets, sessionId, async () => {
    try {
      const sets: SetLogInput[] = []
      for (const entry of await readQueue(sessionId)) {
        if (!isDeletion(entry)) {
          sets.push(entry)
          continue
        }

        const result = await deleteSetAction(sessionId, entry.clientId)
        if (result.error) return 'failed'
        await removeQueued(sessionId, [entry])
      }

      if (sets.length > 0) {
        const result = await syncSetsAction({ sessionId, sets })
        if (result.error) return 'failed'
        await removeQueued(sessionId, sets)
      }

      return (await readQueue(sessionId)).length === 0 ? 'synced' : 'pending'
    } catch {
      return 'failed'
    }
  })
}

export type FinishOutcome =
  | { status: 'sent' }
  | { status: 'failed' }
  /** The server answered, and sending the same thing again would get the same answer. */
  | { status: 'refused'; reason: string }

const sendingFinishes = new Map<string, Promise<FinishOutcome>>()

/**
 * Sends a finished workout: its sets, then the finish itself.
 *
 * In that order because finishing with sets unsent leaves a COMPLETED session whose work is
 * stranded in IndexedDB — invisible to insights, to personal bests and to the next session's
 * ghost values, and unrecoverable once the draft is cleared.
 */
export function sendFinish({
  sessionId,
  feedback,
  endedAt,
}: WaitingWorkout): Promise<FinishOutcome> {
  return shared(sendingFinishes, sessionId, async () => {
    try {
      let sets = await sendSets(sessionId)
      // It may have been a send already under way, from before the last set was logged.
      if (sets === 'pending') sets = await sendSets(sessionId)
      if (sets !== 'synced') return { status: 'failed' }

      const { error } = await finishSessionAction(sessionId, feedback, endedAt)
      // The sets stay, and the session is still open to be finished again.
      if (error) {
        await forgetWaiting(sessionId)
        return { status: 'refused', reason: error }
      }

      await clearSession(sessionId)
      await forgetWaiting(sessionId)
      return { status: 'sent' }
    } catch {
      return { status: 'failed' }
    }
  })
}
