import { del, get, set } from 'idb-keyval'
import { setLogInputSchema, type SetLogInput } from '@/lib/validation/session'
import { z } from 'zod'

/**
 * The offline write-through store for an active session.
 *
 * The gym has bad signal and logging a set has to feel instant, so every set is written
 * here first and to the server second. IndexedDB rather than localStorage because this
 * survives a tab crash mid-session and holds structured data without a serialise step in
 * the hot path.
 *
 * Everything is namespaced by session id, so finishing one session cannot strand another's
 * queue, and everything is validated on the way out — a store on the user's own device is
 * still an input this code did not write.
 */
const queueKey = (sessionId: string) => `ledger:queue:${sessionId}`
const draftKey = (sessionId: string) => `ledger:draft:${sessionId}`

/**
 * Every mutation of the queue is a read, a change and a write, and IndexedDB round trips take
 * long enough that two of them can interleave. Two ticks a few milliseconds apart — the end
 * of a superset round — would both read the same queue and the second write would erase the
 * first, silently losing a set the interface had already shown as logged.
 *
 * A promise chain rather than a lock: there is one queue per tab, the operations are
 * milliseconds long, and a rejected one must not wedge the chain for everything after it.
 */
let mutations: Promise<unknown> = Promise.resolve()

function serialised<T>(work: () => Promise<T>): Promise<T> {
  const next = mutations.then(work, work)
  mutations = next.then(
    () => undefined,
    () => undefined,
  )
  return next
}

async function readRaw<T>(key: string, schema: z.ZodType<T>): Promise<T | null> {
  try {
    const stored = await get(key)
    if (stored === undefined) return null
    const parsed = schema.safeParse(stored)
    return parsed.success ? parsed.data : null
  } catch {
    // Private browsing, a cleared store, a browser with IndexedDB disabled. The session
    // still works; it just loses the offline guarantee, which is better than not loading.
    return null
  }
}

/**
 * Everything in the queue that is still a valid set.
 *
 * Validated entry by entry, not as a whole array. Parsing the array in one go meant a single
 * unusable row — a hand-typed RIR of 12, a fat-fingered weight — made the entire queue read
 * as empty, which the drain then reported as "Saved" while every unsent set in it was thrown
 * away. Dropping one bad row loses one set; dropping the array loses the session.
 */
export async function readQueue(sessionId: string): Promise<SetLogInput[]> {
  const stored = await readRaw(queueKey(sessionId), z.array(z.unknown()))
  if (!stored) return []

  const valid: SetLogInput[] = []
  for (const candidate of stored) {
    const parsed = setLogInputSchema.safeParse(candidate)
    if (parsed.success) valid.push(parsed.data)
  }

  return valid
}

/** Adds or replaces a set in the queue, keyed by its clientId. */
export async function enqueueSet(sessionId: string, entry: SetLogInput): Promise<void> {
  return serialised(async () => {
    const queue = await readQueue(sessionId)
    const next = [...queue.filter((item) => item.clientId !== entry.clientId), entry]
    try {
      await set(queueKey(sessionId), next)
    } catch {
      // Out of quota or storage blocked. The set is already in React state and will be sent
      // on the next drain; only the crash-survival guarantee is lost.
    }
  })
}

/** Takes a set back out of the queue — used when the user un-ticks it before it is sent. */
export async function dequeueSet(sessionId: string, clientId: string): Promise<void> {
  return removeQueued(sessionId, [clientId])
}

export async function removeQueued(sessionId: string, clientIds: readonly string[]): Promise<void> {
  return serialised(async () => {
    const sent = new Set(clientIds)
    const remaining = (await readQueue(sessionId)).filter((item) => !sent.has(item.clientId))

    try {
      if (remaining.length === 0) await del(queueKey(sessionId))
      else await set(queueKey(sessionId), remaining)
    } catch {
      // Same as above: worst case a set is sent twice, and the write is idempotent.
    }
  })
}

/**
 * The whole grid as the user last left it, including part-typed numbers.
 *
 * Kept separately from the queue because it holds sets that are not finished — a weight
 * entered but not ticked is worth restoring after a reload and is not worth sending.
 */
export const sessionDraftSchema = z.object({
  sessionId: z.string(),
  updatedAt: z.number(),
  slots: z.array(
    z.object({
      slotId: z.string(),
      sets: z.array(
        z.object({
          clientId: z.string(),
          setNumber: z.number().int(),
          weight: z.string(),
          reps: z.string(),
          rir: z.string(),
          done: z.boolean(),
          isPersonalRecord: z.boolean(),
        }),
      ),
    }),
  ),
})

export type SessionDraft = z.infer<typeof sessionDraftSchema>

export async function readDraft(sessionId: string): Promise<SessionDraft | null> {
  const draft = await readRaw(draftKey(sessionId), sessionDraftSchema)
  return draft?.sessionId === sessionId ? draft : null
}

export async function writeDraft(draft: SessionDraft): Promise<void> {
  try {
    await set(draftKey(draft.sessionId), draft)
  } catch {
    // See enqueueSet. State in memory is unaffected.
  }
}

export async function clearSession(sessionId: string): Promise<void> {
  try {
    await Promise.all([del(queueKey(sessionId)), del(draftKey(sessionId))])
  } catch {
    // Nothing to do about it, and nothing depends on it having worked.
  }
}
