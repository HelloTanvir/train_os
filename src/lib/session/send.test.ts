import 'fake-indexeddb/auto'
import { get, set } from 'idb-keyval'
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { db } from '@/lib/db/client'
import { cancelSession, deleteAllTraining, startSession } from '@/lib/db/sessions-write'
import type { SetLogInput } from '@/lib/validation/session'
import { createTestUser, deleteTestUsers, giveUserAProgram } from '@test/fixtures/db'
import * as actions from './actions'
import { cancelWorkout } from './cancel'
import { enqueueSet, readQueue } from './queue'
import { sendFinish, sendSets, sendStart } from './send'
import {
  forgetWaiting,
  keepWaiting,
  nextSessionId,
  readWaitingSession,
  readWaiting,
  type WaitingFinish,
  type WaitingWorkout,
} from './waiting'

// The real queue, actions and database; only the request between them is stubbed, and can fail.
const caller = vi.hoisted(() => ({ id: '' }))
const network = vi.hoisted(() => ({ mode: 'online' as 'online' | 'offline' | 'reply lost' }))
vi.mock('@/lib/auth/guards', () => ({ requireUser: async () => caller }))
vi.mock('next/cache', () => ({ revalidatePath: () => undefined }))
vi.mock('./actions', async (importOriginal) => {
  const real = await importOriginal<typeof actions>()
  const overTheNetwork =
    <Args extends unknown[], Result>(action: (...args: Args) => Promise<Result>) =>
    async (...args: Args) => {
      if (network.mode === 'offline') throw new TypeError('Failed to fetch')
      const result = await action(...args)
      if (network.mode === 'reply lost') throw new TypeError('Failed to fetch')
      return result
    }
  return {
    ...real,
    startSessionAction: vi.fn(overTheNetwork(real.startSessionAction)),
    syncSetsAction: vi.fn(overTheNetwork(real.syncSetsAction)),
    finishSessionAction: vi.fn(overTheNetwork(real.finishSessionAction)),
    cancelSessionAction: vi.fn(overTheNetwork(real.cancelSessionAction)),
  }
})

const hasDatabase = Boolean(process.env.DATABASE_URL)

describe.skipIf(!hasDatabase).sequential('finishing a workout with no signal', () => {
  let workout: WaitingWorkout & { finish: WaitingFinish }
  let programId = ''
  const sessionId = () => workout.sessionId
  const finish = () => sendFinish(sessionId(), workout.finish)

  const session = () =>
    db().session.findUniqueOrThrow({
      where: { id: sessionId() },
      include: { feedback: { include: { adjustments: true } }, setLogs: true },
    })

  beforeEach(async () => {
    network.mode = 'online'
    vi.clearAllMocks()
    caller.id = (await createTestUser('offline-finish')).id
    programId = await giveUserAProgram(caller.id)
    const day = await db().programDay.findFirstOrThrow({
      where: { programId, dayIndex: 0 },
      include: { slots: true },
    })

    const id = await startSession(caller.id, day.id, 1)
    const startedAt = new Date(Date.now() - 2 * 60 * 60 * 1000)
    await db().session.update({ where: { id }, data: { startedAt } })
    const entry: SetLogInput = {
      clientId: crypto.randomUUID(),
      exerciseId: day.slots[0]!.exerciseId,
      programSlotId: day.slots[0]!.id,
      setNumber: 1,
      weight: 100,
      reps: 5,
      rir: 2,
      isWarmup: false,
      completedAt: new Date(startedAt.getTime() + 60_000),
    }
    await enqueueSet(id, entry)
    workout = {
      sessionId: id,
      userId: caller.id,
      finish: {
        feedback: { pump: 0, soreness: 0, jointPain: 0, workload: 0 },
        endedAt: new Date(startedAt.getTime() + 60 * 60 * 1000),
      },
    }
    expect(await keepWaiting(workout)).toBe(true)
    return () => forgetWaiting(id, 'finish')
  }, 60_000)

  afterAll(deleteTestUsers)

  it('keeps everything on the phone until there is signal, then sends it all', async () => {
    network.mode = 'offline'
    expect(await finish()).toEqual({ status: 'failed' })
    expect(await readWaiting(caller.id)).toEqual([workout])
    expect((await session()).status).toBe('IN_PROGRESS')

    network.mode = 'online'
    expect(await finish()).toEqual({ status: 'sent' })
    const sent = await session()
    expect(sent.status).toBe('COMPLETED')
    expect(sent.endedAt).toEqual(workout.finish.endedAt)
    expect(sent.setLogs).toHaveLength(1)
    expect(sent.feedback?.adjustments.length).toBeGreaterThan(0)
    expect(await readWaiting(caller.id)).toEqual([])
    expect(await readQueue(sessionId())).toEqual([])
  })

  it('never finishes ahead of its sets', async () => {
    vi.mocked(actions.syncSetsAction).mockResolvedValueOnce({ error: 'Could not save yet.' })
    expect(await finish()).toEqual({ status: 'failed' })
    expect(actions.finishSessionAction).not.toHaveBeenCalled()
  })

  it('counts once when the replies are lost and it is sent again', async () => {
    network.mode = 'reply lost'
    await finish() // The sets land.
    network.mode = 'online'
    vi.mocked(actions.finishSessionAction).mockImplementationOnce(async (...args) => {
      const real = await vi.importActual<typeof actions>('./actions')
      await real.finishSessionAction(...args)
      throw new TypeError('Failed to fetch')
    })
    expect(await finish()).toEqual({ status: 'failed' })
    const first = await session()
    expect(first.status).toBe('COMPLETED')

    expect(await finish()).toEqual({ status: 'sent' })
    const second = await session()
    expect(second.setLogs).toHaveLength(1)
    expect(second.endedAt).toEqual(first.endedAt)
    expect(second.feedback?.adjustments).toHaveLength(first.feedback!.adjustments.length)
  })

  it('swaps a painful lift once, however often it is sent', async () => {
    const painful = { ...workout.finish, feedback: { ...workout.finish.feedback, jointPain: 2 } }
    vi.mocked(actions.finishSessionAction).mockImplementationOnce(async (...args) => {
      const real = await vi.importActual<typeof actions>('./actions')
      await real.finishSessionAction(...args)
      throw new TypeError('Failed to fetch')
    })
    await sendFinish(sessionId(), painful)
    const programs = () => db().program.count({ where: { userId: caller.id } })
    const afterFirst = await programs()
    expect(afterFirst).toBe(2)
    expect(await sendFinish(sessionId(), painful)).toEqual({ status: 'sent' })
    expect(await programs()).toBe(afterFirst)
  })

  it('shares one send between the open session and the rest of the app', async () => {
    const both = await Promise.all([finish(), finish()])
    expect(both).toEqual([{ status: 'sent' }, { status: 'sent' }])
    expect(actions.finishSessionAction).toHaveBeenCalledTimes(1)
  })

  it('reopens the workout, sets intact, when the server refuses the finish', async () => {
    const wrong = {
      ...workout.finish,
      feedback: { ...workout.finish.feedback, jointPain: 2, painfulExerciseIds: ['not-in-it'] },
    }
    expect(await sendFinish(sessionId(), wrong)).toMatchObject({ status: 'refused' })
    expect(await readWaiting(caller.id)).toEqual([])
    expect(await session()).toMatchObject({ status: 'IN_PROGRESS', setLogs: [{ weight: 100 }] })
  })

  it.each([
    ['the future', () => new Date(Date.now() + 86_400_000), 'now'],
    ['before the start', () => new Date(0), 'start'],
  ] as const)('does not believe a phone whose clock says %s', async (_name, endedAt, bound) => {
    await sendFinish(sessionId(), { ...workout.finish, endedAt: endedAt() })
    const { startedAt, endedAt: saved } = await session()
    if (bound === 'start') expect(saved).toEqual(startedAt)
    else expect(Math.abs(saved!.getTime() - Date.now())).toBeLessThan(10_000)
  })

  it('is not shown to, or sent by, someone else signed in on the same phone', async () => {
    expect(await readWaiting('someone-else')).toEqual([])
  })

  it('is not lost to an unusable entry beside it', async () => {
    await set('ledger:waiting', [{ sessionId: 7 }, ...((await get('ledger:waiting')) as unknown[])])
    expect(await readWaiting(caller.id)).toEqual([workout])
  })

  it('says so when the phone will not store it', async () => {
    const refuse = () => {
      throw new DOMException('The operation is insecure.', 'SecurityError')
    }
    vi.spyOn(IDBDatabase.prototype, 'transaction').mockImplementation(refuse)
    expect(await keepWaiting(workout)).toBe(false)
    vi.restoreAllMocks()
  })
})

describe.skipIf(!hasDatabase).sequential('starting a workout with no signal', () => {
  const startedAt = new Date(Date.now() - 2 * 60 * 60 * 1000)
  const finish: WaitingFinish = {
    feedback: { pump: 0, soreness: 0, jointPain: 0, workload: 0 },
    endedAt: new Date(startedAt.getTime() + 60 * 60 * 1000),
  }
  let days: { id: string; slots: { id: string; exerciseId: string }[] }[]
  let sessionId = ''

  /** Starts day one on the phone and logs a set in it. */
  async function startOnPhone() {
    const start = { programDayId: days[0]!.id, weekIndex: 1, startedAt }
    await keepWaiting({ sessionId, userId: caller.id, start })
    await enqueueSet(sessionId, {
      clientId: crypto.randomUUID(),
      exerciseId: days[0]!.slots[0]!.exerciseId,
      programSlotId: days[0]!.slots[0]!.id,
      setNumber: 1,
      weight: 100,
      reps: 5,
      rir: 2,
      isWarmup: false,
      completedAt: new Date(startedAt.getTime() + 60_000),
    })
  }

  const sessions = () =>
    db().session.findMany({
      where: { userId: caller.id },
      orderBy: { startedAt: 'asc' },
      include: { setLogs: true, feedback: true },
    })

  beforeEach(async () => {
    network.mode = 'online'
    vi.clearAllMocks()
    await set('ledger:waiting', [])
    caller.id = (await createTestUser('offline-start')).id
    const programId = await giveUserAProgram(caller.id)
    days = await db().programDay.findMany({
      where: { programId },
      orderBy: { dayIndex: 'asc' },
      include: { slots: true },
    })
    sessionId = await nextSessionId(caller.id, days[0]!.id, 1)
  }, 60_000)

  afterAll(deleteTestUsers)

  it('opens under the id the phone gave it, at the time it was started', async () => {
    await startOnPhone()
    network.mode = 'offline'
    expect(await sendSets(sessionId)).toBe('failed')
    expect(await sessions()).toEqual([])

    network.mode = 'online'
    expect(await sendSets(sessionId)).toBe('synced')
    expect(await sessions()).toMatchObject([
      { id: sessionId, status: 'IN_PROGRESS', startedAt, setLogs: [{ weight: 100 }] },
    ])
    expect(await readWaitingSession(sessionId)).toBeUndefined()
  })

  it('opens one session when the reply is lost, or two starts race', async () => {
    await startOnPhone()
    const workout = (await readWaitingSession(sessionId))!
    network.mode = 'reply lost'
    expect(await sendStart(workout)).toEqual({ status: 'failed' })
    network.mode = 'online'
    expect(await Promise.all([sendStart(workout), sendStart(workout)])).toEqual([
      { status: 'sent' },
      { status: 'sent' },
    ])
    expect(await sessions()).toHaveLength(1)
  })

  it('arrives whole when it was also finished with no signal', async () => {
    await startOnPhone()
    await keepWaiting({ sessionId, userId: caller.id, finish })
    expect(await sendFinish(sessionId, finish)).toEqual({ status: 'sent' })
    expect(await sessions()).toMatchObject([
      {
        id: sessionId,
        status: 'COMPLETED',
        startedAt,
        endedAt: finish.endedAt,
        setLogs: [{ weight: 100 }],
        feedback: { pump: 0 },
      },
    ])
    expect(await readWaiting(caller.id)).toEqual([])
  })

  it('waits for a different workout open elsewhere, then is kept beside it', async () => {
    const other = await startSession(caller.id, days[1]!.id, 1)
    await startOnPhone()
    expect(await sendSets(sessionId)).toBe('blocked')
    expect(await readQueue(sessionId)).toHaveLength(1)
    expect(await sessions()).toMatchObject([{ id: other, setLogs: [] }])

    await keepWaiting({ sessionId, userId: caller.id, finish })
    expect(await sendFinish(sessionId, finish)).toEqual({ status: 'sent' })
    expect(await sessions()).toMatchObject([
      { id: sessionId, status: 'COMPLETED', setLogs: [{ weight: 100 }] },
      { id: other, status: 'IN_PROGRESS', setLogs: [] },
    ])
  })

  it('keeps one id for the same planned day, and a new one for any other', async () => {
    const day = days[0]!.id
    expect(await nextSessionId(caller.id, day, 1)).toBe(sessionId)
    expect(await nextSessionId(caller.id, day, 2)).not.toBe(sessionId)
    expect(await nextSessionId('someone-else', day, 1)).not.toBe(sessionId)
  })

  it('lets go of a workout cancelled on another device', async () => {
    await startOnPhone()
    await sendSets(sessionId)
    await cancelSession(caller.id, sessionId)
    await keepWaiting({ sessionId, userId: caller.id, finish })
    await enqueueSet(sessionId, {
      clientId: crypto.randomUUID(),
      exerciseId: days[0]!.slots[0]!.exerciseId,
      programSlotId: days[0]!.slots[0]!.id,
      setNumber: 2,
      weight: 100,
      reps: 5,
      rir: 2,
      isWarmup: false,
      completedAt: new Date(),
    })

    expect(await sendSets(sessionId)).toBe('gone')
    expect(await sendFinish(sessionId, finish)).toMatchObject({ status: 'refused' })
    expect(await readWaiting(caller.id)).toEqual([])
    expect(await sessions()).toMatchObject([{ status: 'ABANDONED', setLogs: [], feedback: null }])
  })

  it('lets go of a workout whose plan was deleted before it could be sent', async () => {
    await startOnPhone()
    await keepWaiting({ sessionId, userId: caller.id, finish })
    await deleteAllTraining(caller.id)
    expect(await sendFinish(sessionId, finish)).toMatchObject({ status: 'refused' })
    expect(await readWaiting(caller.id)).toEqual([])
    expect(await sessions()).toEqual([])
  })

  it('cancels from the phone, whether or not the server has heard of the workout', async () => {
    await startOnPhone()
    network.mode = 'offline'
    expect(await cancelWorkout(sessionId)).toEqual({ status: 'dropped here' })
    expect(await readQueue(sessionId)).toEqual([])
    // The page saved on the phone is under this id, and is what starts it again with no signal.
    expect(await nextSessionId(caller.id, days[0]!.id, 1)).toBe(sessionId)

    network.mode = 'online'
    await startOnPhone()
    await sendSets(sessionId)
    network.mode = 'offline'
    expect(await cancelWorkout(sessionId)).toMatchObject({ status: 'failed' })
    network.mode = 'online'
    expect(await cancelWorkout(sessionId)).toEqual({ status: 'cancelled' })
    expect(await sessions()).toMatchObject([{ status: 'ABANDONED', setLogs: [] }])
    expect(await nextSessionId(caller.id, days[0]!.id, 1)).not.toBe(sessionId)
  })

  it('refuses a day or a session that belongs to someone else', async () => {
    await startOnPhone()
    await sendSets(sessionId)
    const planned = { programDayId: days[0]!.id, weekIndex: 1, startedAt }
    caller.id = (await createTestUser('offline-start-stranger')).id
    expect(await actions.startSessionAction({ sessionId, ...planned })).toEqual({ sessionId: null })

    const programId = await giveUserAProgram(caller.id)
    const own = await db().programDay.findFirstOrThrow({ where: { programId } })
    await expect(
      actions.startSessionAction({ sessionId, ...planned, programDayId: own.id }),
    ).rejects.toThrow()
    expect(await sessions()).toEqual([])
  })
})
