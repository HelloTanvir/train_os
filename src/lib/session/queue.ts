import { del, get, set, update } from 'idb-keyval'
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
const extrasKey = (sessionId: string) => `ledger:extras:${sessionId}`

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

/** Rejects when storage cannot be read, which is not the same as there being nothing in it. */
async function readRaw<T>(key: string, schema: z.ZodType<T>): Promise<T | null> {
  const stored = await get(key)
  if (stored === undefined) return null
  const parsed = schema.safeParse(stored)
  return parsed.success ? parsed.data : null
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
async function readStoredQueue(sessionId: string): Promise<QueueEntry[]> {
  const stored = await readRaw(queueKey(sessionId), z.array(z.unknown()))
  if (!stored) return []

  const valid: QueueEntry[] = []
  for (const candidate of stored) {
    const parsed = queueEntrySchema.safeParse(candidate)
    if (parsed.success) valid.push(parsed.data)
  }

  return valid
}

/**
 * Changes to the queue that storage refused, by session and then clientId. Null marks an entry
 * the server already has but storage could not drop.
 *
 * Private browsing, blocked site data and a full disk all make IndexedDB fail. Without this the
 * set was in neither place the drain looks, so it was never sent and the empty queue read as
 * "Saved". Held here it is sent like any other; it just does not survive the page closing.
 */
type QueueChanges = Map<string, QueueEntry | null>
const unstored = new Map<string, QueueChanges>()

function applyChanges(stored: QueueEntry[], changes: QueueChanges): QueueEntry[] {
  return [
    ...stored.filter((entry) => !changes.has(entry.clientId)),
    ...[...changes.values()].filter((entry) => entry !== null),
  ]
}

/** Everything waiting to be sent, whether or not storage would take it. */
export async function readQueue(sessionId: string): Promise<QueueEntry[]> {
  const stored = await readStoredQueue(sessionId).catch(() => [])
  return applyChanges(stored, unstored.get(sessionId) ?? new Map())
}

/** Whether something waiting to be sent would be lost if the page closed now. */
export function hasUnstoredEntries(sessionId: string): boolean {
  return [...(unstored.get(sessionId)?.values() ?? [])].some((entry) => entry !== null)
}

/**
 * Writes changes to storage along with any it refused earlier. Only call it serialised.
 *
 * A failed read skips the write too: writing over a queue that could not be read would erase it.
 */
async function store(sessionId: string, latest: QueueChanges): Promise<void> {
  const changes: QueueChanges = new Map([...(unstored.get(sessionId) ?? []), ...latest])
  try {
    const next = applyChanges(await readStoredQueue(sessionId), changes)
    if (next.length === 0) await del(queueKey(sessionId))
    else await set(queueKey(sessionId), next)
    unstored.delete(sessionId)
  } catch {
    unstored.set(sessionId, changes)
  }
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
  return serialised(() => store(sessionId, new Map([[entry.clientId, entry]])))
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
    const cleared = (await readQueue(sessionId)).filter((entry) =>
      delivered.has(JSON.stringify(entry)),
    )
    await store(sessionId, new Map(cleared.map((entry) => [entry.clientId, null])))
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
      /** The lift picked for today. Missing when none was, and in drafts from before swaps. */
      exerciseId: z.string().optional(),
      /** Sets the user asked for on top of the plan, or below zero when today was shortened. */
      extraSets: z.number().int().optional(),
      /** The user is doing this half of a superset by itself today. */
      isSplit: z.boolean().optional(),
      sets: z.array(
        z.object({
          clientId: z.string(),
          exerciseId: z.string().optional(),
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

/** Drafts storage has not taken, so leaving the screen and coming back still restores them. */
const unstoredDrafts = new Map<string, SessionDraft>()

export async function readDraft(sessionId: string): Promise<SessionDraft | null> {
  const unstoredDraft = unstoredDrafts.get(sessionId)
  if (unstoredDraft) return unstoredDraft

  const draft = await readRaw(draftKey(sessionId), sessionDraftSchema).catch(() => null)
  return draft?.sessionId === sessionId ? draft : null
}

export async function writeDraft(draft: SessionDraft): Promise<void> {
  unstoredDrafts.set(draft.sessionId, draft)
  try {
    await set(draftKey(draft.sessionId), draft)
    // A newer draft may have been written while this one was landing.
    if (unstoredDrafts.get(draft.sessionId) === draft) unstoredDrafts.delete(draft.sessionId)
  } catch {
    // Stays in memory.
  }
}

/** Lifts added to a session on this phone, by id, whether or not any of their sets are logged. */
export async function readExtraLifts(sessionId: string): Promise<string[]> {
  return (await readRaw(extrasKey(sessionId), z.array(z.string())).catch(() => null)) ?? []
}

export async function addExtraLift(sessionId: string, exerciseId: string): Promise<void> {
  await update<string[]>(extrasKey(sessionId), (ids) => [
    ...new Set([...(ids ?? []), exerciseId]),
  ]).catch(() => undefined)
}

export async function removeExtraLift(sessionId: string, exerciseId: string): Promise<void> {
  await update<string[]>(extrasKey(sessionId), (ids) =>
    (ids ?? []).filter((id) => id !== exerciseId),
  ).catch(() => undefined)
}

export async function clearSession(sessionId: string): Promise<void> {
  unstored.delete(sessionId)
  unstoredDrafts.delete(sessionId)
  try {
    await Promise.all([queueKey, draftKey, extrasKey].map((key) => del(key(sessionId))))
  } catch {
    // Nothing to do about it, and nothing depends on it having worked.
  }
}
