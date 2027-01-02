import { describe, expect, it } from 'vitest'
import { DEFAULT_CONSTRAINTS } from '@/lib/program/defaults'
import {
  compareBlocks,
  reviewBlock,
  type BlockReviewInput,
  type ReviewSession,
  type ReviewSlot,
  type ReviewVersion,
} from './block-review'

type PlannedSlot = Omit<ReviewSlot, 'id' | 'order'>

const WEEKS = 6
const at = (day: number) => new Date(Date.UTC(2026, 0, day))

const slot = (
  name: string,
  role: ReviewSlot['role'],
  primaryMuscle: string,
  movementPattern: string,
  targetSets = 3,
): PlannedSlot => ({
  role,
  targetSets,
  exercise: { id: name, name, primaryMuscle, movementPattern },
})

const BENCH = slot('Bench press', 'ANCHOR', 'CHEST', 'HORIZONTAL_PRESS', 4)
const DB_PRESS = slot('Dumbbell press', 'ANCHOR', 'CHEST', 'HORIZONTAL_PRESS', 4)
const FLY = slot('Cable fly', 'SECONDARY', 'CHEST', 'INCLINE_PRESS')
const PUSHDOWN = slot('Pushdown', 'ISOLATION', 'TRICEPS', 'TRICEPS_PRESS')
const SKULLCRUSHER = slot('Skullcrusher', 'ISOLATION', 'TRICEPS', 'TRICEPS_PRESS')
const CURL = slot('Curl', 'ISOLATION', 'BICEPS', 'CURL')
const SQUAT = slot('Squat', 'ANCHOR', 'QUADS', 'SQUAT', 4)

const day = (dayIndex: number, name: string, ...slots: PlannedSlot[]) => ({
  dayIndex,
  name,
  slots: slots.map((entry, order) => ({ ...entry, order, id: `${dayIndex}-${entry.exercise.id}` })),
})

const version = (overrides: Partial<ReviewVersion> = {}): ReviewVersion => ({
  id: 'v1',
  createdAt: at(1),
  currentWeek: 1,
  note: 'Every muscle is at or above target.',
  days: [day(0, 'Upper', BENCH, FLY, PUSHDOWN), day(1, 'Lower', SQUAT)],
  ...overrides,
})

const session = (
  dayIndex: number,
  weekIndex: number,
  lifts: [string, number, number, number?][] = [],
  versionId = 'v1',
): ReviewSession => ({
  dayIndex,
  weekIndex,
  versionId,
  startedAt: at(1 + weekIndex * 7 + dayIndex),
  sets: lifts.map(([exerciseId, weight, reps, rir = 2]) => ({
    exerciseId,
    exerciseName: exerciseId,
    programSlotId: `${dayIndex}-${exerciseId}`,
    weight,
    reps,
    rir,
  })),
})

const review = (overrides: Partial<BlockReviewInput> = {}) =>
  reviewBlock({
    weeks: WEEKS,
    isActive: true,
    versions: [version()],
    sessions: [],
    skipped: [],
    adjustments: [],
    ...overrides,
  })

const everyDay = Array.from({ length: WEEKS }, (_, week) =>
  [0, 1].map((d) => [d, week + 1] as const),
).flat()

describe('reviewBlock', () => {
  it('has nothing done and nothing changed before the first session', () => {
    const { sessions, sets, lifts, changes } = review()

    expect(sessions).toEqual({ planned: 12, done: 0, dropped: 0, missed: 0, left: 12 })
    expect(sets).toEqual({ asked: 0, done: 0 })
    expect(lifts.map(({ name, first }) => [name, first])).toEqual([
      ['Bench press', null],
      ['Squat', null],
    ])
    expect(changes).toEqual([])
  })

  it('counts a block run exactly as planned, deload included, as complete', () => {
    const sessions = everyDay.map(([dayIndex, week]) => {
      const planned = dayIndex === 0 ? 10 : 4
      // The deload halves each lift, rounding up: 2 + 2 + 2, and 2.
      const asked = week === WEEKS ? (dayIndex === 0 ? 6 : 2) : planned
      return session(
        dayIndex,
        week,
        Array.from({ length: asked }, () => ['Bench press', 60, 6]),
      )
    })
    const result = review({ sessions })

    expect(result.sessions).toEqual({ planned: 12, done: 12, dropped: 0, missed: 0, left: 0 })
    expect(result.sets.done).toBe(result.sets.asked)
    expect(result.changes).toEqual([])
  })

  it('compares the best sets of the first and last normal weeks, not the deload', () => {
    const { lifts } = review({
      sessions: [
        session(0, 1, [
          ['Bench press', 40, 8],
          ['Bench press', 60, 6],
        ]),
        session(0, 5, [['Bench press', 67.5, 8]]),
        session(0, 6, [['Bench press', 50, 5]]),
      ],
    })

    expect(lifts[0]).toMatchObject({
      sessions: 3,
      first: { weight: 60, reps: 6 },
      last: { weight: 67.5, reps: 8 },
      isInPlan: true,
    })
  })

  it('shows a lift trained only in the deload rather than calling it untrained', () => {
    const { lifts } = review({ sessions: [session(0, 6, [['Bench press', 50, 5]])] })
    expect(lifts[0]).toMatchObject({ sessions: 1, last: { weight: 50 } })
  })

  it('names a swap with its week and the reason frozen with it', () => {
    const swapped = version({
      id: 'v2',
      createdAt: at(24),
      note: 'You reported shoulder pain, so Bench press was swapped for Dumbbell press.',
      days: [day(0, 'Upper', DB_PRESS, FLY, PUSHDOWN), day(1, 'Lower', SQUAT)],
    })
    const { changes, lifts } = review({
      versions: [version(), swapped],
      sessions: [
        session(0, 1),
        session(0, 3, [['Bench press', 60, 6]]),
        session(0, 4, [['Dumbbell press', 25, 6]], 'v2'),
      ],
    })

    expect(changes).toEqual([
      {
        kind: 'LIFTS',
        week: 3,
        reason: swapped.note,
        swaps: [{ dayName: 'Upper', from: 'Bench press', to: 'Dumbbell press' }],
        removed: [],
      },
    ])
    expect(lifts.map(({ name, isInPlan }) => [name, isInPlan])).toEqual([
      ['Bench press', false],
      ['Squat', true],
      ['Dumbbell press', true],
    ])
  })

  it('pairs swaps by movement when a lift cut for time renumbers the rest', () => {
    const { changes } = review({
      versions: [
        version({ days: [day(0, 'Upper', BENCH, CURL, PUSHDOWN)] }),
        version({
          id: 'v2',
          createdAt: at(2),
          note: null,
          days: [day(0, 'Upper', BENCH, SKULLCRUSHER)],
        }),
      ],
    })

    expect(changes).toEqual([
      {
        kind: 'LIFTS',
        week: 1,
        reason: null,
        swaps: [{ dayName: 'Upper', from: 'Pushdown', to: 'Skullcrusher' }],
        removed: [{ dayName: 'Upper', name: 'Curl' }],
      },
    ])
  })

  const easy = (
    muscle: 'CHEST' | 'TRICEPS' | 'QUADS',
    dayIndex = 0,
    weekIndex = 2,
    setDelta = 1,
  ) => ({
    dayIndex,
    weekIndex,
    muscle,
    setDelta,
    reason: 'low pump',
  })

  it('reports the sets feedback really added, as one change, and asks for them', () => {
    const adjustments = [easy('CHEST'), easy('TRICEPS')]
    const result = review({ adjustments, sessions: [session(0, 2)] })

    expect(result.changes).toEqual([
      {
        kind: 'SETS',
        week: 2,
        dayName: 'Upper',
        change: 1,
        muscles: ['CHEST', 'TRICEPS'],
        reason: 'low pump',
      },
    ])
    expect(result.sets.asked).toBe(12)
  })

  it('says nothing of feedback that could change nothing, because only a main lift trains it', () => {
    expect(review({ adjustments: [easy('QUADS', 1)] }).changes).toEqual([])
  })

  it('takes the newest answer when a day was rated twice', () => {
    const { changes } = review({ adjustments: [easy('CHEST'), easy('CHEST', 0, 2, -1)] })
    expect(changes).toMatchObject([{ kind: 'SETS', change: -1 }])
  })

  it('leaves out a set change for a day that was then dropped or never reached', () => {
    const adjustments = [easy('CHEST')]
    expect(
      review({ adjustments, skipped: [{ dayIndex: 0, weekIndex: 2 }] }).changes.map((c) => c.kind),
    ).toEqual(['DROPPED'])
    expect(review({ adjustments, isActive: false }).changes).toEqual([])
  })

  it('counts dropped days once and groups them by week', () => {
    const { sessions, changes } = review({
      sessions: [session(0, 1)],
      skipped: [
        { dayIndex: 0, weekIndex: 2 },
        { dayIndex: 1, weekIndex: 2 },
        // The same day again, from an earlier version of the block.
        { dayIndex: 1, weekIndex: 2 },
        // Dropped, then trained after all.
        { dayIndex: 0, weekIndex: 1 },
      ],
    })

    expect(sessions).toEqual({ planned: 12, done: 1, dropped: 2, missed: 0, left: 9 })
    expect(changes).toEqual([{ kind: 'DROPPED', week: 2, dayNames: ['Upper', 'Lower'] }])
  })

  it('explains the sessions an early deload passed over', () => {
    const { sessions, changes } = review({
      versions: [version({ currentWeek: 6 })],
      sessions: [session(0, 1), session(1, 1), session(0, 2)],
    })

    expect(sessions).toEqual({ planned: 12, done: 3, dropped: 0, missed: 7, left: 2 })
    expect(changes).toEqual([{ kind: 'EARLY_DELOAD', week: 2, missed: 7 }])
  })

  it('counts what was left of a block rebuilt partway as not trained', () => {
    const { sessions, changes } = review({ isActive: false, sessions: [session(0, 1)] })
    expect(sessions).toMatchObject({ done: 1, missed: 11, left: 0 })
    expect(changes).toEqual([])
  })

  it('names a lift done in place of a planned one, and still counts its sets', () => {
    const swapped = session(0, 2, [
      ['Skullcrusher', 30, 12],
      ['Skullcrusher', 30, 12],
    ])
    for (const set of swapped.sets) set.programSlotId = '0-Pushdown'
    const { changes, sets } = review({ sessions: [swapped] })

    expect(changes).toEqual([
      {
        kind: 'ONE_DAY_SWAP',
        week: 2,
        dayName: 'Upper',
        swaps: [{ from: 'Pushdown', to: 'Skullcrusher' }],
      },
    ])
    expect(sets.done).toBe(2)
  })

  it('puts changes in week order', () => {
    const { changes } = review({
      adjustments: [easy('CHEST', 0, 4), easy('CHEST', 0, 2)],
      skipped: [{ dayIndex: 1, weekIndex: 3 }],
    })
    expect(changes.map(({ week }) => week)).toEqual([2, 3, 4])
  })
})

describe('compareBlocks', () => {
  const before = { days: [day(0, 'Upper', BENCH, FLY, PUSHDOWN)], constraints: DEFAULT_CONSTRAINTS }

  it('separates the main lifts that stayed from the accessories that rotated', () => {
    const next = {
      days: [day(0, 'Upper', BENCH, FLY, SKULLCRUSHER)],
      constraints: DEFAULT_CONSTRAINTS,
    }
    expect(compareBlocks(before, next, [])).toEqual({
      kept: ['Bench press'],
      dropped: [],
      added: [],
      accessories: { total: 2, repeated: 1 },
      leftOut: [],
      settings: [],
    })
  })

  it('names what hurt only when the new block really leaves it out', () => {
    const next = { days: [day(0, 'Upper', DB_PRESS, FLY)], constraints: DEFAULT_CONSTRAINTS }
    const result = compareBlocks(before, next, [
      { id: 'Bench press', name: 'Bench press' },
      { id: 'Cable fly', name: 'Cable fly' },
    ])
    expect(result).toMatchObject({
      dropped: ['Bench press'],
      added: ['Dumbbell press'],
      leftOut: ['Bench press'],
    })
  })

  it('lists the settings that changed', () => {
    const { settings } = compareBlocks(
      before,
      {
        ...before,
        constraints: {
          ...DEFAULT_CONSTRAINTS,
          plan: 'LEGS_GLUTES',
          daysPerWeek: 3,
          experience: 'ADVANCED',
          sessionMinutes: 45,
          supersets: false,
          trisets: true,
          availableEquipment: ['DUMBBELL', 'BODYWEIGHT'],
          priorityMuscles: ['SIDE_DELT'],
        },
      },
      [],
    )
    expect(settings).toEqual([
      'Plan: Balanced to Legs and glutes.',
      'Days a week: 4 to 3.',
      expect.stringMatching(/^Training experience: “6 months to 2 years” is now “/),
      'Minutes a session: 60 to 45.',
      'Supersets: turned off.',
      'Trisets: turned on.',
      'Equipment removed: barbell, machine, cable.',
      'Priority muscles: none to side delt.',
    ])
  })

  it('does not claim nothing changed when the settings cannot be read', () => {
    expect(compareBlocks({ ...before, constraints: null }, before, []).settings).toBeNull()
  })
})
