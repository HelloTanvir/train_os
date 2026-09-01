import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import type { SetLogInput } from '@/lib/validation/session'
import { clearSession, enqueueSet, readDraft, readQueue, removeQueued, writeDraft } from './queue'

const SESSION = 'session-under-test'

const entry = (overrides: Partial<SetLogInput> = {}): SetLogInput => ({
  clientId: crypto.randomUUID(),
  exerciseId: 'exercise-1',
  programSlotId: 'slot-1',
  setNumber: 1,
  weight: 100,
  reps: 5,
  rir: 2,
  isWarmup: false,
  completedAt: new Date(),
  ...overrides,
})

describe('the offline queue', () => {
  beforeEach(async () => {
    await clearSession(SESSION)
  })

  it('starts empty', async () => {
    expect(await readQueue(SESSION)).toEqual([])
  })

  it('holds what it is given', async () => {
    const set = entry()
    await enqueueSet(SESSION, set)

    const queue = await readQueue(SESSION)
    expect(queue).toHaveLength(1)
    expect(queue[0]?.clientId).toBe(set.clientId)
  })

  it('replaces a set rather than queuing it twice', async () => {
    const set = entry({ weight: 100 })
    await enqueueSet(SESSION, set)
    await enqueueSet(SESSION, { ...set, weight: 105 })

    const queue = await readQueue(SESSION)
    expect(queue).toHaveLength(1)
    expect(queue[0]?.weight).toBe(105)
  })

  /**
   * The one that matters. Every mutation is a read, a change and a write, and IndexedDB round
   * trips are long enough for two to interleave — the end of a superset round is two ticks a
   * few milliseconds apart. Without serialisation the second write erases the first, and a set
   * the interface had already shown as logged never reaches the server.
   */
  it('loses nothing when several sets are logged at once', async () => {
    const sets = Array.from({ length: 12 }, (_, index) => entry({ setNumber: index + 1 }))
    await Promise.all(sets.map((set) => enqueueSet(SESSION, set)))

    const queue = await readQueue(SESSION)
    expect(queue).toHaveLength(sets.length)
    expect(new Set(queue.map((item) => item.clientId))).toEqual(
      new Set(sets.map((item) => item.clientId)),
    )
  })

  it('loses nothing when a drain overlaps a new set', async () => {
    const first = entry({ setNumber: 1 })
    const second = entry({ setNumber: 2 })
    await enqueueSet(SESSION, first)

    await Promise.all([removeQueued(SESSION, [first.clientId]), enqueueSet(SESSION, second)])

    const queue = await readQueue(SESSION)
    expect(queue.map((item) => item.clientId)).toEqual([second.clientId])
  })

  it('empties once everything has been sent', async () => {
    const set = entry()
    await enqueueSet(SESSION, set)
    await removeQueued(SESSION, [set.clientId])

    expect(await readQueue(SESSION)).toEqual([])
  })

  it('ignores a clientId that is not in the queue', async () => {
    const set = entry()
    await enqueueSet(SESSION, set)
    await removeQueued(SESSION, ['never-queued'])

    expect(await readQueue(SESSION)).toHaveLength(1)
  })

  it('keeps one session’s queue out of another’s', async () => {
    await enqueueSet(SESSION, entry())
    await enqueueSet('a-different-session', entry())

    expect(await readQueue(SESSION)).toHaveLength(1)
    await clearSession('a-different-session')
  })

  it('refuses rubbish it did not write rather than crashing the session', async () => {
    await enqueueSet(SESSION, entry())
    const { set } = await import('idb-keyval')
    await set(`ledger:queue:${SESSION}`, [{ nonsense: true }])

    expect(await readQueue(SESSION)).toEqual([])
  })
})

describe('the session draft', () => {
  beforeEach(async () => {
    await clearSession(SESSION)
  })

  it('restores what was half typed', async () => {
    await writeDraft({
      sessionId: SESSION,
      updatedAt: 1,
      slots: [
        {
          slotId: 'slot-1',
          sets: [
            {
              clientId: 'c1',
              setNumber: 1,
              weight: '10',
              reps: '',
              rir: '',
              done: false,
              isPersonalRecord: false,
            },
          ],
        },
      ],
    })

    const draft = await readDraft(SESSION)
    expect(draft?.slots[0]?.sets[0]?.weight).toBe('10')
  })

  it('does not hand one session the draft of another', async () => {
    await writeDraft({ sessionId: 'elsewhere', updatedAt: 1, slots: [] })
    expect(await readDraft(SESSION)).toBeNull()
    await clearSession('elsewhere')
  })

  it('is gone once the session is finished', async () => {
    await writeDraft({ sessionId: SESSION, updatedAt: 1, slots: [] })
    await clearSession(SESSION)
    expect(await readDraft(SESSION)).toBeNull()
  })
})

describe('a queue with something unusable in it', () => {
  beforeEach(async () => {
    await clearSession(SESSION)
  })

  /**
   * The whole queue used to be parsed as one array, so a single unusable row made it read as
   * empty — which the drain reported as "Saved" while every unsent set in it was discarded.
   * One bad row should cost one set, not the session.
   */
  it('keeps every valid set and drops only the bad one', async () => {
    const good = entry({ setNumber: 1 })
    const alsoGood = entry({ setNumber: 3 })
    await enqueueSet(SESSION, good)
    await enqueueSet(SESSION, alsoGood)

    const { get, set } = await import('idb-keyval')
    const stored = (await get(`ledger:queue:${SESSION}`)) as unknown[]
    await set(`ledger:queue:${SESSION}`, [stored[0], { rubbish: true }, stored[1]])

    const queue = await readQueue(SESSION)
    expect(queue.map((item) => item.setNumber)).toEqual([1, 3])
  })

  it('reads an entirely unusable store as empty rather than throwing', async () => {
    const { set } = await import('idb-keyval')
    await set(`ledger:queue:${SESSION}`, 'not even an array')

    expect(await readQueue(SESSION)).toEqual([])
  })
})
