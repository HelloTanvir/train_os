import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import type { HistoryImport, ImportedWorkoutInput } from '@/lib/validation/history'
import { createTestUser, deleteTestUsers, giveUserAProgram } from '@test/fixtures/db'
import {
  deleteImportedHistory,
  findLiftChoices,
  getFullHistory,
  getImportedPerformance,
  getImportSummary,
  getLiftSessions,
  importWorkouts,
} from './history'
import { getActiveProgram, type StoredProgram } from './programs'
import { getPersonalBests, getPreviousPerformance } from './sessions'
import { finishSession, recordSets, startSession } from './sessions-write'

const hasDatabase = Boolean(process.env.DATABASE_URL)
const CLEAN = { pump: 1, soreness: 1, jointPain: 0, workload: 1 }
const DAY_MS = 86_400_000

const daysAgo = (days: number) => new Date(Date.now() - days * DAY_MS)
const workout = (
  startedAt: Date,
  weight: number,
  overrides: Partial<ImportedWorkoutInput['sets'][number]> = {},
): ImportedWorkoutInput => ({
  title: 'Push',
  startedAt,
  endedAt: null,
  sets: [{ liftName: 'Bench', weight, reps: 5, rir: null, isWarmup: false, ...overrides }],
})

let user: Awaited<ReturnType<typeof createTestUser>>
let program: StoredProgram
let bench = ''

const bring = (workouts: ImportedWorkoutInput[], overrides: Partial<HistoryImport> = {}) =>
  importWorkouts(user, { unit: 'KG', workouts, matches: { Bench: bench }, ...overrides })

const suggested = async () => (await getImportedPerformance(user.id, [bench])).get(bench)

/** Trains the first lift of the plan in Ledger itself. */
async function train(weight: number, painful = false, week = 1): Promise<string> {
  const day = program.days[0]!
  const sessionId = await startSession(user.id, day.id, week)
  await recordSets(user.id, sessionId, [
    {
      clientId: crypto.randomUUID(),
      exerciseId: bench,
      programSlotId: day.slots[0]!.id,
      setNumber: 1,
      weight,
      reps: 5,
      rir: 2,
      isWarmup: false,
      completedAt: new Date(),
    },
  ])
  await finishSession(
    user.id,
    sessionId,
    painful ? { ...CLEAN, jointPain: 2, painfulExerciseIds: [bench] } : CLEAN,
  )
  return sessionId
}

describe.skipIf(!hasDatabase).sequential('imported history', () => {
  beforeEach(async () => {
    await deleteTestUsers()
    user = await createTestUser('importer')
    await giveUserAProgram(user.id)
    program = (await getActiveProgram(user.id))!
    bench = program.days[0]!.slots[0]!.exercise.id
  }, 60_000)

  afterAll(deleteTestUsers)

  it('changes nothing when the same file comes in twice', async () => {
    const file = [workout(daysAgo(9), 100), workout(daysAgo(2), 105)]
    expect(await bring(file)).toBe(2)
    expect(await bring(file)).toBe(2)

    expect(await getImportSummary(user.id)).toMatchObject({ workouts: 2, sets: 2 })
  })

  it('adds what is new, corrects what is repeated and keeps the rest', async () => {
    const [old, repeated] = [workout(daysAgo(9), 100), workout(daysAgo(5), 100)]
    await bring([old, repeated], { matches: {} })
    expect(await suggested()).toBeUndefined()

    await bring([repeated, workout(daysAgo(2), 110)])
    expect(await getImportSummary(user.id)).toMatchObject({ workouts: 3 })
    expect(await suggested()).toEqual([{ weight: 110, reps: 5, rir: null }])
  })

  it('keeps a lift with no match, and one matched to something that is not there', async () => {
    await bring([workout(daysAgo(2), 100)], { matches: { Bench: 'no-such-exercise' } })
    expect((await getFullHistory(user.id))[0]!.sets[0]!.liftName).toBe('Bench')
    expect(await suggested()).toBeUndefined()
  })

  it('converts to the unit the user logs in', async () => {
    const lifter = { ...user, unitPreference: 'LB' as const }
    const batch = { unit: 'KG' as const, matches: { Bench: bench } }
    await importWorkouts(lifter, { ...batch, workouts: [workout(daysAgo(2), 102.06)] })
    expect((await suggested())?.[0]?.weight).toBe(225)
  })

  it('suggests from the last recent workout, warm-ups aside', async () => {
    await bring([workout(daysAgo(200), 140)])
    expect(await suggested()).toBeUndefined()

    await bring([
      workout(daysAgo(30), 120),
      workout(daysAgo(10), 100),
      workout(daysAgo(3), 60, { isWarmup: true }),
    ])
    expect(await suggested()).toEqual([{ weight: 100, reps: 5, rir: null }])
  })

  it('keeps an imported drop set, without counting it for records or suggestions', async () => {
    await bring([workout(daysAgo(10), 100), workout(daysAgo(3), 200, { isDropSet: true })])

    expect(await suggested()).toEqual([{ weight: 100, reps: 5, rir: null }])
    expect((await getPersonalBests(user.id, [bench])).get(bench)?.weight).toBe(100)
    const exported = await getFullHistory(user.id)
    expect(exported.map((entry) => entry.sets[0]!.isDropSet)).toEqual([false, true])
  })

  it('suggests nothing for a lift that has hurt', async () => {
    await bring([workout(daysAgo(10), 100)])
    await train(60, true)
    expect(await suggested()).toBeUndefined()
  })

  it('counts for records but is never last time', async () => {
    await bring([workout(daysAgo(10), 100), workout(daysAgo(9), 200, { isWarmup: true })])
    await train(60)

    expect((await getPersonalBests(user.id, [bench])).get(bench)).toEqual({
      weight: 100,
      reps: 5,
      rir: 0,
    })
    const last = (await getPreviousPerformance(user.id, [bench])).get(bench)
    expect(last?.sets.map((set) => set.weight)).toEqual([60])
  })

  it('stays with its owner', async () => {
    await bring([workout(daysAgo(2), 100)])
    const other = await createTestUser('stranger')

    expect(await getImportSummary(other.id)).toBeNull()
    expect(await getFullHistory(other.id)).toEqual([])
    expect((await getImportedPerformance(other.id, [bench])).size).toBe(0)
    expect((await getPersonalBests(other.id, [bench])).size).toBe(0)

    await deleteImportedHistory(other.id)
    expect(await getImportSummary(user.id)).toMatchObject({ workouts: 1 })
  })

  it('goes away without touching what Ledger logged', async () => {
    await bring([workout(daysAgo(2), 100)])
    await train(60)
    await deleteImportedHistory(user.id)

    const history = await getFullHistory(user.id)
    expect(history.map((entry) => entry.sets[0]!.weight)).toEqual([60])
  })

  it('exports both kinds, and takes its own export back without doubling a session', async () => {
    await bring([workout(daysAgo(2), 100)])
    await train(60)

    const exported = await getFullHistory(user.id)
    expect(exported.map((entry) => entry.sets[0]!.weight)).toEqual([100, 60])

    // As the file has it: to the minute.
    const file = exported.map((entry) => ({
      ...entry,
      startedAt: new Date(Math.floor(entry.startedAt.getTime() / 60_000) * 60_000),
    }))
    await deleteImportedHistory(user.id)
    expect(await bring(file)).toBe(1)
    expect(await getFullHistory(user.id)).toHaveLength(2)
  })

  it('refuses numbers no set can have, whatever the caller checked', async () => {
    await expect(bring([workout(daysAgo(2), 100, { reps: 0 })])).rejects.toThrow()
    await expect(bring([workout(daysAgo(2), 100, { rir: 11 })])).rejects.toThrow()
    expect(await getImportSummary(user.id)).toBeNull()
  })

  it('finds the lifts Hevy names after our own', async () => {
    const names = {
      'Bench Press (Barbell)': 'Barbell bench press',
      'Bench Press (Dumbbell)': 'Flat dumbbell press',
      'Squat (Barbell)': 'Barbell back squat',
      'Deadlift (Barbell)': 'Conventional deadlift',
      'Romanian Deadlift (Dumbbell)': 'Dumbbell Romanian deadlift',
      'Overhead Press (Barbell)': 'Standing overhead press',
      'Incline Bench Press (Dumbbell)': 'Incline dumbbell press',
      'Bent Over Row (Barbell)': 'Barbell row',
      'Lat Pulldown (Cable)': 'Lat pulldown',
      'Lateral Raise (Dumbbell)': 'Dumbbell lateral raise',
      'Seated Leg Curl (Machine)': 'Seated leg curl',
      'Leg Press (Machine)': 'Leg press',
      'Bicep Curl (Dumbbell)': 'Dumbbell curl',
      'Hip Thrust (Barbell)': 'Barbell hip thrust',
      'Triceps Pushdown': 'Cable triceps pushdown',
      'Face Pull': 'Cable face pull',
    }
    const { matches, exercises } = await findLiftChoices(Object.keys(names))
    const nameOf = new Map(exercises.map(({ id, name }) => [id, name]))
    expect(
      Object.fromEntries(Object.keys(names).map((name) => [name, nameOf.get(matches[name] ?? '')])),
    ).toEqual(names)
  })

  it('knows our own lifts by the names an export uses', async () => {
    const { exercises } = await findLiftChoices([])
    const { matches } = await findLiftChoices(exercises.map(({ name }) => name))
    // These two read as Hevy's names for a lift of our own, which is the likelier meaning.
    expect(
      exercises.filter(({ id, name }) => matches[name] !== id).map(({ name }) => name),
    ).toEqual(['Face Pull', 'Triceps Pushdown'])
  })
})

describe.skipIf(!hasDatabase).sequential('the history of a lift', () => {
  beforeEach(async () => {
    await deleteTestUsers()
    user = await createTestUser('looker')
    await giveUserAProgram(user.id)
    program = (await getActiveProgram(user.id))!
    bench = program.days[0]!.slots[0]!.exercise.id
  }, 60_000)

  afterAll(deleteTestUsers)

  const sessions = async () => (await getLiftSessions(user.id, [bench])).get(bench)
  const weights = async () =>
    (await sessions())?.map((session) => session.sets.map((set) => set.weight))

  it('lists workouts newest first, imported ones included and warm-ups left out', async () => {
    await bring([
      workout(daysAgo(9), 90),
      workout(daysAgo(2), 95),
      workout(daysAgo(1), 40, { isWarmup: true }),
    ])
    await train(100)
    expect(await weights()).toEqual([[100], [95], [90]])
  })

  it('says which workout was an easy week', async () => {
    await train(100, false, 5)
    await train(60, false, 6)
    expect((await sessions())?.map((session) => session.isDeload)).toEqual([true, false])
  })

  it('keeps the sets of a workout in the order they were done', async () => {
    const day = program.days[0]!
    const sessionId = await startSession(user.id, day.id, 1)
    await recordSets(
      user.id,
      sessionId,
      // Across two slots, so the set numbers repeat and only the time tells them apart.
      [100, 90, 50].map((weight, index) => ({
        clientId: crypto.randomUUID(),
        exerciseId: bench,
        programSlotId: index < 2 ? day.slots[0]!.id : day.slots[1]!.id,
        setNumber: index < 2 ? index + 1 : 1,
        weight,
        reps: 5,
        rir: 2,
        isWarmup: false,
        completedAt: new Date(Date.now() + index * 60_000),
      })),
    )
    // Not finished, so it is today's workout and not history.
    expect(await sessions()).toBeUndefined()

    await finishSession(user.id, sessionId, CLEAN)
    expect(await weights()).toEqual([[100, 90, 50]])
  })

  it('stops at the last ten', async () => {
    await bring(Array.from({ length: 12 }, (_, index) => workout(daysAgo(index + 1), 100 - index)))
    expect(await weights()).toEqual(Array.from({ length: 10 }, (_, index) => [100 - index]))
  })

  it('never shows what someone else lifted', async () => {
    await train(100)
    const other = await createTestUser('someone-else')
    expect((await getLiftSessions(other.id, [bench])).size).toBe(0)
  })
})
