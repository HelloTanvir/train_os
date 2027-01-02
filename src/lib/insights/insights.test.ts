import { describe, expect, it } from 'vitest'
import { buildInsights } from './insights'

const points = (values: [number, number][]) =>
  values.map(([e1rm, rir], index) => ({
    sessionId: `s${index}`,
    date: new Date(2026, 0, index + 1),
    topSetE1rm: e1rm,
    averageRir: rir,
    plannedRir: 2,
  }))

const DRIFTING = points([
  [100, 3],
  [100, 2],
  [100, 1],
])
const CLIMBING = points([
  [100, 2],
  [104, 2],
  [108, 2],
])

const report = {
  splitName: 'Upper / Lower ×2',
  splitRationale: 'because',
  estimatedMinutesPerDay: [60, 60, 60, 60],
  ledger: {
    rows: [],
    shortfalls: [
      {
        muscle: 'HAMSTRINGS' as const,
        missingSets: 3,
        reason: 'DAYS' as const,
        explanation: 'At 4 days there is no slot left to give it.',
        options: ['Train 5 days a week.'],
      },
    ],
  },
  notes: [],
  uncovered: [],
  carried: {},
  trimmed: [],
}

const build = (overrides: Partial<Parameters<typeof buildInsights>[0]> = {}) =>
  buildInsights({
    exercises: [],
    report,
    currentWeek: 3,
    totalWeeks: 6,
    ...overrides,
  })

describe('buildInsights', () => {
  it('leads with what needs a decision, not with praise', () => {
    const insights = build({
      exercises: [
        { exerciseId: 'a', name: 'Barbell bench press', points: DRIFTING },
        { exerciseId: 'b', name: 'Barbell back squat', points: CLIMBING },
      ],
    })

    expect(insights[0]?.tone).toBe('warn')
    expect(insights[insights.length - 1]?.tone).toBe('ok')
  })

  it('says a lift has stalled when the effort rose and the load did not', () => {
    const insights = build({
      exercises: [{ exerciseId: 'a', name: 'Barbell bench press', points: DRIFTING }],
    })

    const stall = insights.find((insight) => insight.id === 'drift-a')
    expect(stall?.title).toBe('Barbell bench press has stalled')
    expect(stall?.detail).toContain('harder by about 1 rep more than the plan asks')
    // A rebuild keeps the main lifts, so waiting for the next block changes nothing.
    expect(stall?.detail).toContain('Your next block keeps this lift')
  })

  it('carries the shortfall reason through from the engine', () => {
    const shortfall = build().find((insight) => insight.id === 'shortfall-HAMSTRINGS')
    expect(shortfall?.title).toBe('Hamstrings is under target')
    expect(shortfall?.detail).toContain('Train 5 days a week.')
  })

  it('counts down to the deload and says why loads stay', () => {
    const deload = build().find((insight) => insight.id === 'deload-ahead')
    expect(deload?.title).toBe('Easy week in 3 weeks')
    expect(deload?.detail).toContain('weights stay exactly where they are')
  })

  it('says nothing about the deload during the deload', () => {
    expect(
      build({ currentWeek: 6 }).find((insight) => insight.id === 'deload-ahead'),
    ).toBeUndefined()
  })

  it('tells the user to leave a working lift alone', () => {
    const insights = build({
      exercises: [{ exerciseId: 'b', name: 'Barbell back squat', points: CLIMBING }],
    })
    expect(insights.find((insight) => insight.id === 'climbing-b')?.detail).toContain(
      'Leave it alone',
    )
  })

  it('has nothing to say about a lift with two sessions behind it', () => {
    const insights = build({
      exercises: [
        {
          exerciseId: 'c',
          name: 'New lift',
          points: points([
            [100, 2],
            [102, 2],
          ]),
        },
      ],
    })
    expect(insights.some((insight) => insight.id.endsWith('-c'))).toBe(false)
  })
})
