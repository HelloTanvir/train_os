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

/** An undone set, waiting to be taken off the server. */
const queuedDeletionSchema = z.object({ clientId: z.string().min(1), deleted: z.literal(true) })

/**
 * Either half of what can happen to a set. A set is stored exactly as it was before deletions
 * were queued, so a queue already sitting on someone's phone still reads.
 */
const queueEntrySchema = z.union([queuedDeletionSchema, setLogInputSchema])

export type QueuedDeletion = z.infer<typeof queuedDeletionSchema>
export type QueueEntry = z.infer<typeof queueEntrySchema>

export function isDeletion(entry: QueueEntry): entry is QueuedDeletion {
  return 'deleted' in entry
}

/**
 * Everything in the queue that is still a valid entry.
 *
 * Validated entry by entry, not as a whole array. Parsing the array in one go meant a single
 * unusable row — a hand-typed RIR of 12, a fat-fingered weight — made the entire queue read
 * as empty, which the drain then reported as "Saved" while every unsent set in it was thrown
 * away. Dropping one bad row loses one set; dropping the array loses the session.
 */
export async function readQueue(sessionId: string): Promise<QueueEntry[]> {
  const stored = await readRaw(queueKey(sessionId), z.array(z.unknown()))
  if (!stored) return []

  const valid: QueueEntry[] = []
  for (const candidate of stored) {
    const parsed = queueEntrySchema.safeParse(candidate)
    if (parsed.success) valid.push(parsed.data)
  }

  return valid
}

/** Adds or replaces a set in the queue, keyed by its clientId. */
export async function enqueueSet(sessionId: string, entry: SetLogInput): Promise<void> {
  return enqueue(sessionId, entry)
}

/**
 * Queues the removal of a set, replacing any unsent version of it.
 *
 * Queued even when the set looks unsent. A write can reach the server and lose its response,
 * and simply dropping it from the queue would leave that row there for good. Deleting a row
 * that never arrived costs nothing.
 */
export async function enqueueDeletion(sessionId: string, clientId: string): Promise<void> {
  return enqueue(sessionId, { clientId, deleted: true })
}

/** One entry per clientId, so the queue only ever holds the user's latest intention. */
async function enqueue(sessionId: string, entry: QueueEntry): Promise<void> {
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

/**
 * Clears entries that have reached the server.
 *
 * Compared whole rather than by clientId. The user can undo or correct a set while its earlier
 * version is still on the wire, and clearing by id would discard the change along with it.
 */
export async function removeQueued(sessionId: string, sent: readonly QueueEntry[]): Promise<void> {
  return serialised(async () => {
    const delivered = new Set(sent.map((entry) => JSON.stringify(entry)))
    const remaining = (await readQueue(sessionId)).filter(
      (entry) => !delivered.has(JSON.stringify(entry)),
    )

    try {
      if (remaining.length === 0) await del(queueKey(sessionId))
      else await set(queueKey(sessionId), remaining)
    } catch {
      // Same as above: worst case an entry is sent twice, and both kinds are idempotent.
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
