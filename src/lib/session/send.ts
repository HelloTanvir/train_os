import type { SetLogInput } from '@/lib/validation/session'
import { deleteSetAction, finishSessionAction, startSessionAction, syncSetsAction } from './actions'
import { clearSession, isDeletion, readQueue, removeQueued } from './queue'
import {
  forgetWaiting,
  readWaitingSession,
  type WaitingFinish,
  type WaitingWorkout,
} from './waiting'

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

export type StartOutcome =
  | { status: 'sent' }
  | { status: 'failed' }
  /** Another workout is already open, and there can only be one. */
  | { status: 'blocked'; openSessionId: string }
  /** Cancelled, deleted, or its plan was, on another device. */
  | { status: 'gone' }

/**
 * Tells the server about a workout started on this phone.
 *
 * One that is already finished is created finished, so it never competes with a workout open on
 * another device: both are kept.
 */
export async function sendStart({
  sessionId,
  start,
  finish,
}: WaitingWorkout): Promise<StartOutcome> {
  if (!start) return { status: 'sent' }
  try {
    const opened = await startSessionAction({ sessionId, ...start, endedAt: finish?.endedAt })
    if (opened.sessionId === null) {
      await forgetWaiting(sessionId, 'start')
      return { status: 'gone' }
    }
    if (opened.sessionId !== sessionId) {
      return { status: 'blocked', openSessionId: opened.sessionId }
    }
    await forgetWaiting(sessionId, 'start')
    return { status: 'sent' }
  } catch {
    return { status: 'failed' }
  }
}

/** `pending` when something was logged or undone while this was sending. */
export type SetsOutcome = 'synced' | 'pending' | 'failed' | 'blocked' | 'gone'

const sendingSets = new Map<string, Promise<SetsOutcome>>()

/** Sends whatever the phone is holding for a session: its start, if that is waiting, then its sets. */
export function sendSets(sessionId: string): Promise<SetsOutcome> {
  return shared(sendingSets, sessionId, async () => {
    try {
      const workout = await readWaitingSession(sessionId)
      if (workout) {
        const { status } = await sendStart(workout)
        if (status !== 'sent') return status
      }

      const sets: SetLogInput[] = []
      for (const entry of await readQueue(sessionId)) {
        if (!isDeletion(entry)) {
          sets.push(entry)
          continue
        }

        const result = await deleteSetAction(sessionId, entry.clientId)
        if (result.gone) return 'gone'
        if (result.error) return 'failed'
        await removeQueued(sessionId, [entry])
      }

      if (sets.length > 0) {
        const result = await syncSetsAction({ sessionId, sets })
        if (result.gone) return 'gone'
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
export function sendFinish(
  sessionId: string,
  { feedback, endedAt }: WaitingFinish,
): Promise<FinishOutcome> {
  return shared(sendingFinishes, sessionId, async () => {
    try {
      let sets = await sendSets(sessionId)
      // It may have been a send already under way, from before the last set or the finish.
      if (sets === 'pending' || sets === 'blocked') sets = await sendSets(sessionId)
      // The finish gets the same answer, and with it the reason to show.
      if (sets !== 'synced' && sets !== 'gone') return { status: 'failed' }

      const { error } = await finishSessionAction(sessionId, feedback, endedAt)
      if (error) {
        await forgetWaiting(sessionId, 'finish')
        return { status: 'refused', reason: error }
      }

      await clearSession(sessionId)
      await forgetWaiting(sessionId, 'finish')
      return { status: 'sent' }
    } catch {
      return { status: 'failed' }
    }
  })
}
