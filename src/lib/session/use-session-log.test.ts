// @vitest-environment happy-dom
import 'fake-indexeddb/auto'
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { afterAll, beforeAll, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest'
import { db } from '@/lib/db/client'
import { getPersonalBests } from '@/lib/db/sessions'
import { deleteSet, finishSession, recordSets, startSession } from '@/lib/db/sessions-write'
import { createTestUser, deleteTestUsers, giveUserAProgram } from '@test/fixtures/db'
import { deleteSetAction, syncSetsAction } from './actions'
import { dropSlotId, dropSlotOf } from './drop-slots'
import { extraSlotId } from './extra-lifts'
import { clearSession, readQueue } from './queue'
import {
  slotToday,
  dropAhead,
  suggestedSet,
  useSessionLog,
  type LoggedSet,
  type SlotInput,
} from './use-session-log'

const hasDatabase = Boolean(process.env.DATABASE_URL)

/**
 * The real hook, a real IndexedDB queue and the real database. Only the network between them
 * is faked, because what these tests are about is what survives it failing.
 */
vi.mock('./actions', () => ({ syncSetsAction: vi.fn(), deleteSetAction: vi.fn() }))

type Network = 'online' | 'offline' | 'response lost'
let network: Network = 'online'
/** While set, a request reaches the server but its response is held back. */
let held: Promise<void> | null = null

async function send(write: () => Promise<unknown>) {
  const [mode, response] = [network, held]
  if (mode === 'offline') throw new TypeError('Failed to fetch')
  await write()
  await response
  if (mode === 'response lost') throw new TypeError('Failed to fetch')
  return { error: null }
}

/** What a browser refusing site data looks like, whether or not a connection is already open. */
function blockStorage() {
  const refuse = () => {
    throw new DOMException('The operation is insecure.', 'SecurityError')
  }
  vi.spyOn(indexedDB, 'open').mockImplementation(refuse)
  vi.spyOn(IDBDatabase.prototype, 'transaction').mockImplementation(refuse)
}

let userId = ''
let programDayId = ''
let slotId = ''
let exerciseId = ''
let standInId = ''
let sessionId = ''

const serverSets = () =>
  db().setLog.findMany({
    where: { sessionId },
    orderBy: { setNumber: 'asc' },
    select: {
      clientId: true,
      exerciseId: true,
      setNumber: true,
      weight: true,
      reps: true,
      rir: true,
      isDropSet: true,
    },
  })
const serverWeights = async () => (await serverSets()).map((set) => set.weight)

/** Lets React and IndexedDB settle between attempts; a failure thrown inside `act` drops updates. */
const until = (assertion: () => unknown) =>
  vi.waitFor(async () => {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 5))
    })
    await assertion()
  })

/**
 * Opens the session the way the page does: the server's rows first, then the hook. `listed` stands
 * in for those rows when the page is an old copy, and `lastTime` for what last session
 * left behind, on a lift of another kind where the test needs one.
 */
async function openSession(
  listed?: Awaited<ReturnType<typeof serverSets>>,
  lastTime: Pick<SlotInput, 'previous' | 'suggestedReps'> & Partial<SlotInput> = { previous: [] },
) {
  const readSlots = async () => {
    const onServer = await serverSets()
    const main = {
      slotId,
      exerciseId,
      targetSets: 3,
      repRangeLow: 5,
      repRangeHigh: 8,
      equipment: 'BARBELL' as const,
      unit: 'KG' as const,
      gym: null,
      alternatives: [
        {
          exerciseId: standInId,
          equipment: 'DUMBBELL' as const,
          previous: [{ setNumber: 1, weight: 30, reps: 6, rir: 2 }],
          personalBest: null,
          repRangeLow: 5,
          repRangeHigh: 8,
        },
      ],
      ...lastTime,
      personalBest: { weight: 102, reps: 5, rir: 2 },
      targetRir: 3,
      logged: onServer.filter((set) => !set.isDropSet),
    }
    const loggedDrops = onServer.filter((set) => set.isDropSet)
    return [main, dropSlotOf({ ...main, hasDropSet: true, loggedDrops })]
  }
  let slots = await readSlots()
  if (listed) slots = slots.map((slot, index) => (index === 0 ? { ...slot, logged: listed } : slot))
  let hook!: ReturnType<typeof useSessionLog>
  function Screen() {
    hook = useSessionLog(sessionId, slots)
    return null
  }

  const root = createRoot(document.createElement('div'))
  await act(async () => root.render(createElement(Screen)))
  await until(() => expect(hook.restoring).toBe(false))

  return {
    /** Ticked weights, with null for a row that is not ticked. */
    ticked: () => hook.log[0]?.sets.map((set) => (set.done ? Number(set.weight) : null)),
    typed: () => hook.log[0]?.sets.map((set) => set.weight),
    syncState: () => hook.syncState,
    tick: async (index: number, weight: number, repsLeft = 2) => {
      await act(async () => hook.update(slotId, index, { weight: String(weight), reps: '5' }))
      await act(async () => {
        expect(hook.completeSet(slotId, index, repsLeft)).toMatchObject({ ok: true })
      })
    },
    /** One tap on how many reps were left, with nothing typed. */
    tap: (index: number) =>
      act(async () => {
        expect(hook.completeSet(slotId, index, 2)).toMatchObject({ ok: true })
      }),
    drop: (index: number, reps: number) =>
      act(async () => {
        expect(hook.completeDrop(slotId, index, reps)).toMatchObject({ ok: true })
      }),
    undoDrop: (index: number) => act(async () => hook.undoSet(dropSlotId(slotId), index)),
    drops: () => hook.log[1]?.sets.map((set) => (set.done ? Number(set.weight) : null)),
    resizeDrops: (sets: number) =>
      act(async () => hook.resize(new Map([[dropSlotId(slotId), sets]]))),
    stats: () => hook.stats,
    complete: (index: number) => hook.completeSet(slotId, index, 2),
    addSet: () => act(async () => hook.addSet(slotId)),
    resize: (sets: number) => act(async () => hook.resize(new Map([[slotId, sets]]))),
    split: (isSplit: boolean) => act(async () => hook.splitSuperset([slotId], isSplit)),
    isSplit: () => hook.log[0]?.isSplit,
    swap: (to: string) => act(async () => hook.swapLift(slotId, to)),
    /** The lift on the card, and the weight one tap on a row would log. */
    lift: () => slotToday(slots[0]!, hook.log[0]).exerciseId,
    offered: (index: number) => {
      const slotLog = hook.log[0]!
      return suggestedSet(slotToday(slots[0]!, slotLog), slotLog.sets, index).weight
    },
    undo: (index: number) => act(async () => hook.undoSet(slotId, index)),
    drain: async () => {
      let emptied = false
      await act(async () => {
        emptied = await hook.drain()
      })
      return emptied
    },
    type: (index: number, weight: string) =>
      act(async () => hook.update(slotId, index, { weight })),
    reps: (index: number, reps: string) => act(async () => hook.update(slotId, index, { reps })),
    records: () => hook.log[0]?.sets.map((set) => set.isPersonalRecord),
    /** What the realtime handler does. `meanwhile` runs after the server has answered. */
    refresh: async (meanwhile?: () => Promise<void>) => {
      await act(async () => hook.prepareRefresh())
      slots = await readSlots()
      await meanwhile?.()
      await act(async () => root.render(createElement(Screen)))
    },
    close: () => act(async () => root.unmount()),
  }
}

type Screen = Awaited<ReturnType<typeof openSession>>

const saved = (screen: Screen) =>
  until(async () => {
    expect(await readQueue(sessionId)).toEqual([])
    expect(screen.syncState()).toBe('synced')
  })
const stuck = (screen: Screen) =>
  until(async () => {
    expect(await readQueue(sessionId)).not.toEqual([])
    expect(screen.syncState()).toBe('offline')
  })

describe('the next set of a lift with a history', () => {
  const slot: SlotInput = {
    slotId: 'slot',
    exerciseId: 'press',
    targetSets: 4,
    repRangeLow: 5,
    repRangeHigh: 8,
    targetRir: 2,
    equipment: 'DUMBBELL',
    unit: 'KG',
    gym: null,
    previous: [{ setNumber: 1, weight: 40, reps: 8, rir: 2 }],
    suggestedWeight: 42.5,
    suggestedReps: 5,
    personalBest: null,
    alternatives: [],
    logged: [],
  }
  /** What is offered after these sets, each `[weight, reps, reps left]`. */
  const after = (done: [number, number, number][], overrides: Partial<SlotInput> = {}) => {
    const sets = done.map(([weight, reps, rir], index): LoggedSet => ({
      clientId: String(index),
      exerciseId: 'press',
      setNumber: index + 1,
      weight: String(weight),
      reps: String(reps),
      rir: String(rir),
      done: true,
      isPersonalRecord: false,
    }))
    return suggestedSet({ ...slot, ...overrides }, sets, sets.length)
  }

  it('names the drop during the last set, and follows the weight on screen', () => {
    const row = (done: boolean, weight = ''): LoggedSet => ({
      clientId: crypto.randomUUID(),
      exerciseId: 'press',
      setNumber: 1,
      weight,
      reps: done ? '8' : '',
      rir: done ? '2' : '',
      done,
      isPersonalRecord: false,
    })
    const last = [row(true, '40'), row(false)]

    expect(dropAhead(slot, [row(false), row(false)], [row(false)])).toBeNull()
    expect(dropAhead(slot, last, [row(false)])).toBe(30)
    expect(dropAhead(slot, [row(true, '40'), row(false, '20')], [row(false)])).toBe(15)
    expect(dropAhead(slot, last, [row(false, '25')])).toBe(25)
    expect(dropAhead(slot, last, [])).toBeNull()
    expect(dropAhead(slot, [row(true, '40')], [row(false)])).toBeNull()
  })

  it('keeps to the plan while the sets reach the range', () => {
    expect(after([])).toEqual({ weight: 42.5, reps: 5, fit: null })
    expect(after([[42.5, 5, 0]])).toEqual({ weight: 42.5, reps: 5, fit: null })
  })

  it('stays at a weight the lifter chose over the one offered, for every set after it', () => {
    expect(after([[45, 6, 2]])).toEqual({ weight: 45, reps: 5, fit: null })
    expect(
      after([
        [45, 6, 2],
        [45, 5, 1],
      ]).weight,
    ).toBe(45)
    expect(after([[37.5, 8, 2]]).weight).toBe(37.5)
    expect(after([[45, 3, 0]])).toMatchObject({ weight: 40, fit: 'TOO_HEAVY' })
  })

  it('follows a weight that changed from set to set last time, until the lifter changes it', () => {
    const waves: Partial<SlotInput> = {
      suggestedWeight: undefined,
      previous: [
        { setNumber: 1, weight: 40, reps: 8, rir: 2 },
        { setNumber: 2, weight: 45, reps: 6, rir: 2 },
      ],
    }
    expect(after([[40, 8, 2]], waves).weight).toBe(45)
    expect(after([[42.5, 8, 2]], waves).weight).toBe(42.5)
  })

  it('comes down after a set under the range, further when nothing was left', () => {
    expect(after([[42.5, 4, 2]])).toEqual({ weight: 40, reps: 5, fit: 'TOO_HEAVY' })
    expect(after([[42.5, 4, 0]])).toEqual({ weight: 37.5, reps: 5, fit: 'TOO_HEAVY' })
  })

  it('stays at the lighter weight once it fits, and never climbs past it', () => {
    expect(
      after([
        [42.5, 4, 2],
        [40, 6, 2],
      ]),
    ).toEqual({ weight: 40, reps: 6, fit: 'FITS' })
    expect(
      after([
        [42.5, 4, 2],
        [40, 12, 5],
      ]).weight,
    ).toBe(40)
  })

  it('comes down again when the lighter weight is missed too', () => {
    expect(
      after([
        [42.5, 3, 2],
        [40, 3, 2],
      ]).weight,
    ).toBe(37.5)
  })

  it('changes nothing for a set stopped early, or a lift with no weight to size', () => {
    expect(after([[42.5, 4, 5]])).toEqual({ weight: 42.5, reps: 5, fit: 'FITS' })
    expect(after([[10, 4, 0]], { equipment: 'BODYWEIGHT', suggestedWeight: 10 })).toEqual({
      weight: 10,
      reps: 5,
      fit: null,
    })
  })

  it('starts from the plan again for a lift swapped to after a miss', () => {
    expect(after([[42.5, 3, 0]], { exerciseId: 'other' }).weight).toBe(42.5)
  })
})

describe.skipIf(!hasDatabase).sequential('logging a set', () => {
  let screen: Screen

  const reload = async () => {
    await screen.close()
    screen = await openSession()
  }

  beforeAll(async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
    await deleteTestUsers()
    userId = (await createTestUser('undo')).id
    const programId = await giveUserAProgram(userId)
    const slot = await db().programSlot.findFirstOrThrow({
      where: { programDay: { programId } },
      select: { id: true, exerciseId: true, programDayId: true },
    })
    slotId = slot.id
    exerciseId = slot.exerciseId
    standInId = (await db().exercise.findFirstOrThrow({ where: { slug: 'weighted-dip' } })).id
    programDayId = slot.programDayId
  }, 60_000)

  beforeEach(async () => {
    network = 'online'
    held = null
    vi.mocked(syncSetsAction)
      .mockReset()
      .mockImplementation((payload) =>
        send(() => recordSets(userId, payload.sessionId, payload.sets)),
      )
    vi.mocked(deleteSetAction)
      .mockReset()
      .mockImplementation((id, clientId) => send(() => deleteSet(userId, id, clientId)))

    await db().session.deleteMany({ where: { userId } })
    sessionId = await startSession(userId, programDayId, 1)
    screen = await openSession()
    return async () => {
      await screen.close()
      vi.restoreAllMocks()
      await clearSession(sessionId)
    }
  })

  afterAll(async () => {
    vi.unstubAllGlobals()
    await deleteTestUsers()
  })

  it('logs a drop lighter than the last set, apart from the sets that are counted', async () => {
    await screen.tick(0, 100)
    await screen.drop(0, 7)
    await saved(screen)

    expect(screen.drops()).toEqual([75])
    expect(screen.stats()).toMatchObject({ completed: 1, totalSets: 3, volume: 500 })
    expect(await db().setLog.findMany({ where: { sessionId, isDropSet: true } })).toMatchObject([
      { programSlotId: slotId, exerciseId, setNumber: 4, weight: 75, reps: 7, rir: 0 },
    ])
  })

  it('keeps a drop logged with no signal through a reload, and sends it once', async () => {
    await screen.tick(0, 100)
    await saved(screen)
    network = 'offline'
    await screen.drop(0, 7)
    await stuck(screen)
    await reload()
    expect(screen.drops()).toEqual([75])
    expect(screen.ticked()).toEqual([100, null, null])

    network = 'online'
    await screen.drain()
    await saved(screen)
    await reload()
    expect(screen.drops()).toEqual([75])
    expect(await db().setLog.count({ where: { sessionId, isDropSet: true } })).toBe(1)
  })

  it('takes a second drop from the first, and takes one back', async () => {
    await screen.tick(0, 100)
    await screen.resizeDrops(2)
    await screen.drop(0, 7)
    await saved(screen)
    await screen.drop(1, 6)
    await saved(screen)
    expect(screen.drops()).toEqual([75, 57.5])

    await screen.undoDrop(1)
    await saved(screen)
    await reload()
    expect(screen.drops()).toEqual([75, null])
    expect(await serverWeights()).toEqual([100, 75])
  })

  it('goes back to one drop when the second is not wanted after all', async () => {
    await screen.tick(0, 100)
    await screen.resizeDrops(2)
    await screen.resizeDrops(1)
    await screen.drop(0, 7)
    await saved(screen)
    await reload()
    expect(screen.drops()).toEqual([75])
  })

  it('remembers that a drop was skipped', async () => {
    await screen.tick(0, 100)
    await screen.resizeDrops(0)
    await saved(screen)
    await reload()
    expect(screen.drops()).toEqual([])
  })

  it('logs a drop as the lift the slot was swapped to', async () => {
    await screen.swap(standInId)
    await screen.tick(0, 30)
    await screen.drop(0, 7)
    await saved(screen)
    expect(await serverSets()).toMatchObject([
      { exerciseId: standInId, isDropSet: false },
      { exerciseId: standInId, isDropSet: true, weight: 22.5 },
    ])
  })

  it('stores the reps left that were tapped, and the new answer when a set is changed', async () => {
    await screen.tick(0, 100, 0)
    await saved(screen)
    expect((await serverSets()).map((set) => set.rir)).toEqual([0])

    await screen.undo(0)
    await screen.tap(0)
    await saved(screen)
    expect((await serverSets()).map((set) => set.rir)).toEqual([2])
  })

  it('repeats the last set’s weight for a set that last session did not have', async () => {
    await screen.close()
    screen = await openSession(undefined, {
      previous: [
        { setNumber: 1, weight: 100, reps: 6, rir: 2 },
        { setNumber: 2, weight: 95, reps: 5, rir: 2 },
      ],
      suggestedReps: 6,
    })

    for (const index of [0, 1, 2]) {
      await screen.tap(index)
      await saved(screen)
    }
    expect((await serverSets()).map(({ weight, reps }) => [weight, reps])).toEqual([
      [100, 6],
      [95, 6],
      [95, 6],
    ])
  })

  describe('more than the plan asks for', () => {
    it('keeps an added set through a reload and a refresh, and logs it on the slot', async () => {
      for (const index of [0, 1, 2]) await screen.tick(index, 100)
      await screen.addSet()
      expect(screen.ticked()).toEqual([100, 100, 100, null])

      await until(async () => expect(await screen.drain()).toBe(true))
      await screen.refresh()
      expect(screen.ticked()).toEqual([100, 100, 100, null])
      await reload()
      expect(screen.ticked()).toEqual([100, 100, 100, null])

      network = 'offline'
      await screen.tick(3, 80)
      await stuck(screen)
      await reload()
      expect(screen.ticked()).toEqual([100, 100, 100, 80])

      network = 'online'
      expect(await screen.drain()).toBe(true)
      expect(await db().setLog.count({ where: { sessionId, programSlotId: slotId } })).toBe(4)
    })

    it('logs a lift of the user’s own without a slot', async () => {
      const planned = slotId
      onTestFinished(() => {
        slotId = planned
      })
      slotId = extraSlotId(exerciseId)
      await reload()
      await screen.tick(0, 100)
      await saved(screen)

      expect(
        await db().setLog.findMany({
          where: { sessionId },
          select: { exerciseId: true, programSlotId: true },
        }),
      ).toEqual([{ exerciseId, programSlotId: null }])
    })
  })

  describe('shortened for the day', () => {
    it('keeps fewer sets through a reload and a refresh, with no signal, and brings them back', async () => {
      network = 'offline'
      await screen.tick(0, 100)
      await screen.resize(2)
      expect(screen.ticked()).toEqual([100, null])
      await reload()
      expect(screen.ticked()).toEqual([100, null])

      network = 'online'
      await until(async () => expect(await screen.drain()).toBe(true))
      await screen.refresh()
      expect(screen.ticked()).toEqual([100, null])

      await screen.resize(3)
      expect(screen.ticked()).toEqual([100, null, null])
      await reload()
      expect(screen.ticked()).toEqual([100, null, null])
    })

    it('remembers a superset done one at a time through a reload and a refresh', async () => {
      await screen.split(true)
      await reload()
      expect(screen.isSplit()).toBe(true)
      await screen.refresh()
      expect(screen.isSplit()).toBe(true)

      await screen.split(false)
      await reload()
      expect(screen.isSplit()).toBe(false)
    })

    it('leaves a lift out, and still shows a set another device logs for it', async () => {
      await screen.resize(0)
      await reload()
      expect(screen.ticked()).toEqual([])

      await recordSets(userId, sessionId, [
        {
          clientId: crypto.randomUUID(),
          exerciseId,
          programSlotId: slotId,
          setNumber: 1,
          weight: 90,
          reps: 5,
          rir: 2,
          isWarmup: false,
          completedAt: new Date(),
        },
      ])
      await screen.refresh()
      await until(() => expect(screen.ticked()).toEqual([90]))
    })

    it('never takes away a set already done, and can grow by one again', async () => {
      await screen.tick(0, 100)
      await screen.tick(1, 100)
      await screen.resize(1)
      expect(screen.ticked()).toEqual([100, 100])
      await screen.addSet()
      // Otherwise a set can reach the server after the page was read and leave the queue before it
      // is restored, and be in neither.
      await saved(screen)
      await reload()
      expect(screen.ticked()).toEqual([100, 100, null])
    })
  })

  describe('swapped to another lift for the day', () => {
    const lifts = async () => (await serverSets()).map((set) => [set.exerciseId, set.weight])

    it('logs the rest as the new lift, with its own numbers, and keeps what was done', async () => {
      await screen.tick(0, 100)
      await screen.swap(standInId)
      expect(screen.ticked()).toEqual([100, null, null])
      expect(screen.offered(1)).toBe(30)

      await screen.tap(1)
      await until(async () => expect(await screen.drain()).toBe(true))
      expect(await lifts()).toEqual([
        [exerciseId, 100],
        [standInId, 30],
      ])
    })

    it('survives a reload before anything is ticked, with no signal', async () => {
      network = 'offline'
      await screen.swap(standInId)
      await reload()
      expect(screen.lift()).toBe(standInId)

      await screen.tap(0)
      await stuck(screen)
      await reload()
      expect(screen.ticked()).toEqual([30, null, null])

      network = 'online'
      expect(await screen.drain()).toBe(true)
      expect(await lifts()).toEqual([[standInId, 30]])
    })

    it('does not carry typed numbers across, and gives them back on swapping back', async () => {
      await screen.type(0, '97.5')
      await screen.swap(standInId)
      expect(screen.typed()).toEqual(['', '', ''])

      await screen.swap(exerciseId)
      expect(screen.typed()).toEqual(['97.5', '', ''])
    })

    it('re-logs an undone set as the new lift', async () => {
      await screen.tick(0, 100)
      await saved(screen)
      await screen.swap(standInId)
      await screen.undo(0)
      expect(screen.typed()).toEqual(['', '', ''])

      await screen.tap(0)
      await until(async () => expect(await screen.drain()).toBe(true))
      expect(await lifts()).toEqual([[standInId, 30]])
    })

    it('replaces the lift on a set the server already has', async () => {
      await screen.tick(0, 100)
      await saved(screen)
      const [first] = await serverSets()
      await recordSets(userId, sessionId, [
        {
          ...first!,
          exerciseId: standInId,
          programSlotId: slotId,
          isWarmup: false,
          completedAt: new Date(),
        },
      ])
      expect(await lifts()).toEqual([[standInId, 100]])
    })

    it('reaches a second device with the first set, and a pick made here wins', async () => {
      const logStandIn = (setNumber: number) =>
        recordSets(userId, sessionId, [
          {
            clientId: crypto.randomUUID(),
            exerciseId: standInId,
            programSlotId: slotId,
            setNumber,
            weight: 30,
            reps: 6,
            rir: 2,
            isWarmup: false,
            completedAt: new Date(),
          },
        ])
      await logStandIn(1)
      await screen.refresh()
      await until(() => expect(screen.ticked()).toEqual([30, null, null]))
      expect(screen.lift()).toBe(standInId)

      await screen.swap(exerciseId)
      await logStandIn(2)
      await screen.refresh()
      await until(() => expect(screen.ticked()).toEqual([30, 30, null]))
      expect(screen.lift()).toBe(exerciseId)
    })
  })

  describe('on a lift with no history', () => {
    const loggedSets = async () => (await serverSets()).map(({ weight, reps }) => [weight, reps])

    it('sizes the next set from the first, offline too', async () => {
      network = 'offline'
      // Five reps with ten left is far too light for 5-8: 60 x 1.5 is a max of 90.
      await screen.tick(0, 60, 10)
      await stuck(screen)
      await screen.tap(1)

      network = 'online'
      await until(async () => expect(await screen.drain()).toBe(true))
      expect(await loggedSets()).toEqual([
        [60, 5],
        [70, 5],
      ])
    })

    it('goes back to asking when the first set is undone', async () => {
      await screen.tick(0, 60)
      await saved(screen)
      await screen.undo(0)
      await saved(screen)

      expect(screen.complete(1)).toMatchObject({ ok: false })
    })

    it('asks for a weight instead of logging 0', async () => {
      expect(screen.complete(0)).toEqual({ ok: false, reason: expect.stringContaining('Weight') })
      expect(await serverSets()).toEqual([])
    })

    it('opens on the weight imported history suggests, and the first set takes over', async () => {
      await screen.close()
      screen = await openSession(undefined, { previous: [], suggestedWeight: 80 })
      await screen.reps(0, '5')
      await screen.tap(0)
      await saved(screen)
      await screen.tick(1, 60, 10)
      await saved(screen)
      await screen.tap(2)
      await saved(screen)
      expect(await loggedSets()).toEqual([
        [80, 5],
        [60, 5],
        [70, 5],
      ])
    })

    it('starts a bodyweight lift at 0', async () => {
      await screen.close()
      screen = await openSession(undefined, {
        previous: [],
        equipment: 'BODYWEIGHT',
      })
      await screen.type(0, '')
      expect(screen.complete(0)).toMatchObject({ reason: expect.stringContaining('Reps') })
      await screen.reps(0, '9')
      await screen.tap(0)
      await saved(screen)
      await screen.tap(1)
      await saved(screen)
      expect(await loggedSets()).toEqual([
        [0, 9],
        [0, 9],
      ])
    })
  })

  it('takes it off the server when there is signal', async () => {
    await screen.tick(0, 100)
    await saved(screen)
    expect(await serverWeights()).toEqual([100])

    await screen.undo(0)
    await saved(screen)
    expect(await serverWeights()).toEqual([])
  })

  it('never logs a set undone before it was sent', async () => {
    network = 'offline'
    await screen.tick(0, 100)
    await stuck(screen)
    await screen.undo(0)
    await stuck(screen)

    network = 'online'
    expect(await screen.drain()).toBe(true)
    expect(await serverWeights()).toEqual([])
    expect(syncSetsAction).toHaveBeenCalledTimes(1)
  })

  it('survives a reload offline, then reaches the server', async () => {
    await screen.tick(0, 100)
    await saved(screen)
    await screen.tick(1, 105)
    await saved(screen)

    network = 'offline'
    await screen.undo(1)
    await stuck(screen)
    expect(await serverWeights()).toEqual([100, 105])

    await reload()
    expect(screen.ticked()).toEqual([100, null, null])
    expect(screen.typed()).toEqual(['100', '105', ''])

    network = 'online'
    window.dispatchEvent(new Event('online'))
    await saved(screen)
    expect(await serverWeights()).toEqual([100])

    await reload()
    expect(screen.ticked()).toEqual([100, null, null])
  })

  it('does not let the session finish while an undo is waiting', async () => {
    await screen.tick(0, 100)
    await saved(screen)
    await screen.tick(1, 300)
    await saved(screen)

    network = 'offline'
    await screen.undo(1)
    await stuck(screen)
    expect(await screen.drain()).toBe(false)

    network = 'online'
    expect(await screen.drain()).toBe(true)
    await finishSession(userId, sessionId, { pump: 1, soreness: 1, jointPain: 0, workload: 1 })
    expect((await getPersonalBests(userId, [exerciseId])).get(exerciseId)?.weight).toBe(100)
  })

  it('removes a set that was saved without the phone hearing back', async () => {
    network = 'response lost'
    await screen.tick(0, 100)
    await stuck(screen)
    expect(await serverWeights()).toEqual([100])

    network = 'offline'
    await screen.undo(0)
    await stuck(screen)
    network = 'online'
    expect(await screen.drain()).toBe(true)
    expect(await serverWeights()).toEqual([])
  })

  it('replays the same undo without touching anything else', async () => {
    await screen.tick(0, 100)
    await saved(screen)
    await screen.tick(1, 105)
    await saved(screen)

    network = 'response lost'
    await screen.undo(0)
    await stuck(screen)
    await screen.drain()
    await screen.drain()
    network = 'online'
    expect(await screen.drain()).toBe(true)

    expect(vi.mocked(deleteSetAction).mock.calls.length).toBeGreaterThanOrEqual(4)
    expect(await serverWeights()).toEqual([105])
  })

  it('keeps a set ticked again after an offline undo', async () => {
    await screen.tick(0, 100)
    await saved(screen)

    network = 'offline'
    await screen.undo(0)
    await screen.tick(0, 110)
    await stuck(screen)
    network = 'online'
    await until(async () => expect(await screen.drain()).toBe(true))

    expect(await serverWeights()).toEqual([110])
  })

  it.each([
    ['an undo', false, []],
    ['a correction', true, [110]],
  ])('keeps %s made while the set is still sending', async (_name, retick, expected) => {
    let respond!: () => void
    held = new Promise((resolve) => (respond = resolve))
    await screen.tick(0, 100)
    await until(async () => expect(await serverWeights()).toEqual([100]))
    held = null

    await screen.undo(0)
    if (retick) await screen.tick(0, 110)
    respond()

    // Not "Saved" yet: the change made in the meantime is still waiting.
    await until(() => expect(screen.syncState()).toBe('pending'))
    expect(await screen.drain()).toBe(true)
    expect(await serverWeights()).toEqual(expected)
  })

  it('still shows a set logged but not sent when another in the slot is saved', async () => {
    await screen.tick(0, 100)
    await saved(screen)
    network = 'offline'
    await screen.tick(1, 105)
    await stuck(screen)

    await reload()
    expect(screen.ticked()).toEqual([100, 105, null])

    network = 'online'
    expect(await screen.drain()).toBe(true)
    expect(await serverWeights()).toEqual([100, 105])
  })

  it('unticks a set that was undone on another device', async () => {
    await screen.tick(0, 100)
    await saved(screen)
    await screen.tick(1, 105)
    await saved(screen)
    const [, second] = await serverSets()
    await deleteSet(userId, sessionId, second!.clientId)

    await reload()
    expect(screen.ticked()).toEqual([100, null, null])
  })

  describe('reopened from the copy on the phone', () => {
    /** The page as it was saved when the session opened: before any of these sets. */
    const reopenCopy = async (saved: Awaited<ReturnType<typeof serverSets>> = []) => {
      await screen.close()
      document.documentElement.setAttribute('data-offline-copy', '')
      screen = await openSession(saved)
    }

    beforeEach(() => () => document.documentElement.removeAttribute('data-offline-copy'))

    it('keeps every tick, sent or not, and the record it earned', async () => {
      await screen.tick(0, 105)
      await saved(screen)
      network = 'offline'
      await screen.tick(1, 100)
      await stuck(screen)

      await reopenCopy()
      expect(screen.ticked()).toEqual([105, 100, null])
      expect(screen.records()).toEqual([true, false, false])

      network = 'online'
      expect(await screen.drain()).toBe(true)
      await screen.refresh()
      await until(() => expect(screen.ticked()).toEqual([105, 100, null]))
      expect(await serverWeights()).toEqual([105, 100])
    })

    it('keeps a set undone when the copy still lists it', async () => {
      await screen.tick(0, 100)
      await saved(screen)
      const listed = await serverSets()
      await screen.undo(0)
      await saved(screen)

      await reopenCopy(listed)
      expect(screen.ticked()).toEqual([null, null, null])
    })

    it('believes the server again once it answers', async () => {
      await screen.tick(0, 100)
      await saved(screen)
      await screen.tick(1, 105)
      await saved(screen)
      const [, second] = await serverSets()

      await reopenCopy()
      expect(screen.ticked()).toEqual([100, 105, null])

      await deleteSet(userId, sessionId, second!.clientId)
      await screen.refresh()
      await until(() => expect(screen.ticked()).toEqual([100, null, null]))
    })
  })

  it('does not add spare rows when another device filled the slot', async () => {
    await screen.tick(0, 100)
    await saved(screen)
    const [first] = await serverSets()
    await recordSets(
      userId,
      sessionId,
      [2, 3].map((setNumber) => ({
        ...first!,
        clientId: crypto.randomUUID(),
        setNumber,
        exerciseId,
        programSlotId: slotId,
        isWarmup: false,
        completedAt: new Date(),
      })),
    )

    await reload()
    expect(screen.ticked()).toEqual([100, 100, 100])
  })

  describe('with a second device on the same session', () => {
    const logElsewhere = async (setNumber: number, weight: number) =>
      recordSets(userId, sessionId, [
        {
          clientId: crypto.randomUUID(),
          exerciseId,
          programSlotId: slotId,
          setNumber,
          weight,
          reps: 5,
          rir: 2,
          isWarmup: false,
          completedAt: new Date(),
        },
      ])

    it('takes in its set without losing what is on screen', async () => {
      await screen.tick(0, 105)
      await saved(screen)
      await screen.type(2, '77.5')
      await logElsewhere(2, 60)

      await screen.refresh()
      await until(() => expect(screen.ticked()).toEqual([105, 60, null]))
      expect(screen.typed()).toEqual(['105', '60', '77.5'])
      expect(screen.records()).toEqual([true, false, false])
    })

    it('unticks a set it undid', async () => {
      await screen.tick(0, 100)
      await screen.tick(1, 105)
      await until(async () => expect(await screen.drain()).toBe(true))
      const [, second] = await serverSets()
      await deleteSet(userId, sessionId, second!.clientId)

      await screen.refresh()
      await until(() => expect(screen.ticked()).toEqual([100, null, null]))
    })

    it('keeps a tick and an undo saved after the server had answered', async () => {
      await screen.tick(0, 100)
      await saved(screen)

      await screen.refresh(async () => {
        await screen.undo(0)
        await screen.tick(1, 105)
        await until(async () => expect(await screen.drain()).toBe(true))
      })
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 50))
      })
      expect(screen.ticked()).toEqual([null, 105, null])
      expect(await serverWeights()).toEqual([105])
    })
  })

  describe('with storage blocked', () => {
    const unstored = () => until(() => expect(screen.syncState()).toBe('unstored'))

    beforeEach(() => blockStorage())

    it('still sends sets and undos to the server', async () => {
      await screen.tick(0, 100)
      await saved(screen)
      await screen.tick(1, 105)
      await saved(screen)
      expect(await serverWeights()).toEqual([100, 105])

      await screen.undo(1)
      await saved(screen)
      expect(await serverWeights()).toEqual([100])
    })

    it('says a set is not saved until the server has it', async () => {
      network = 'offline'
      await screen.tick(0, 100)
      await unstored()
      // Finishing the session relies on this.
      expect(await screen.drain()).toBe(false)

      network = 'online'
      window.dispatchEvent(new Event('online'))
      await saved(screen)
      expect(await serverWeights()).toEqual([100])
    })

    it('keeps an unsent set when the screen is left and reopened', async () => {
      network = 'offline'
      await screen.tick(0, 100)
      await unstored()

      await reload()
      expect(screen.ticked()).toEqual([100, null, null])

      network = 'online'
      expect(await screen.drain()).toBe(true)
      expect(await serverWeights()).toEqual([100])
    })
  })
})
