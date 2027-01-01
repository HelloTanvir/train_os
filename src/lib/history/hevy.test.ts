import { describe, expect, it } from 'vitest'
import type { ImportedWorkoutInput } from '@/lib/validation/history'
import { parseCsv } from './csv'
import { formatHevy, parseHevy, type HevyHistory } from './hevy'

/**
 * The header and the row layout are from published samples of real exports. No export of our own
 * has been through this.
 */
const HEADER =
  '"title","start_time","end_time","description","exercise_title","superset_id","exercise_notes","set_index","set_type","weight_kg","reps","distance_km","duration_seconds","rpe"'

const row = ({
  start = '28 Mar 2025, 17:29',
  lift = 'Bench Press (Barbell)',
  type = 'normal',
  weight = '100',
  reps = '5',
  rpe = '',
} = {}) =>
  `"Upper","${start}","28 Mar 2025, 18:52","","${lift}",,"",0,"${type}",${weight},${reps},,0,${rpe}`

const read = (...rows: string[]): HevyHistory => {
  const result = parseHevy([HEADER, ...rows].join('\n'))
  if (!result.ok) throw new Error(result.reason)
  return result.history
}
const firstSet = (options: Parameters<typeof row>[0]) => read(row(options)).workouts[0]!.sets[0]!

describe('reading delimited text', () => {
  it('keeps commas, quotes and line breaks inside quotes', () => {
    expect(parseCsv('a,b\r\n"x, ""y""\nz",2\r\n')).toEqual([
      ['a', 'b'],
      ['x, "y"\nz', '2'],
    ])
  })

  it('reads tabs, a byte order mark, and a file with no last line break', () => {
    expect(parseCsv('\uFEFFa\tb\n1,5\t')).toEqual([
      ['a', 'b'],
      ['1,5', ''],
    ])
  })
})

describe('reading a Hevy export', () => {
  it('groups rows into workouts by their start, on the local clock', () => {
    const { workouts, unit } = read(
      row(),
      row({ lift: 'Squat (Barbell)' }),
      row({ start: '30 Mar 2025, 09:05' }),
    )
    expect(unit).toBe('KG')
    expect(workouts.map((workout) => workout.sets.length)).toEqual([2, 1])
    expect(workouts[0]).toMatchObject({
      title: 'Upper',
      startedAt: new Date(2025, 2, 28, 17, 29),
      endedAt: new Date(2025, 2, 28, 18, 52),
    })
  })

  it.each([
    ['Mar 28, 2025, 5:29 PM', new Date(2025, 2, 28, 17, 29)],
    ['Jan 5, 2026, 12:30 AM', new Date(2026, 0, 5, 0, 30)],
    ['5 Jan 2026, 12:30', new Date(2026, 0, 5, 12, 30)],
  ])('reads %s', (start, expected) => {
    expect(read(row({ start })).workouts[0]!.startedAt).toEqual(expected)
  })

  it.each(['5 9月 2026, 20:39', '31 Feb 2025, 10:00', '', '2025-03-28'])(
    'refuses the whole file over a date it cannot read: "%s"',
    (start) => {
      const result = parseHevy([HEADER, row(), row({ start })].join('\n'))
      expect(result).toMatchObject({ ok: false, reason: expect.stringContaining('English') })
    },
  )

  it.each([
    ['8', 'normal', 2],
    ['8.5', 'normal', 1],
    ['10', 'normal', 0],
    ['', 'failure', 0],
    ['', 'normal', null],
    ['0', 'normal', null],
  ])('reads RPE "%s" on a %s set as %s in reserve', (rpe, type, rir) => {
    expect(firstSet({ rpe, type }).rir).toBe(rir)
  })

  it('marks warm-ups, and takes no weight as none added', () => {
    expect(firstSet({ type: 'warmup' }).isWarmup).toBe(true)
    expect(firstSet({ type: 'dropset' }).isWarmup).toBe(false)
    expect(firstSet({ type: 'dropset' }).isDropSet).toBe(true)
    expect(firstSet({ weight: '' }).weight).toBe(0)
  })

  it('leaves out and counts sets with no reps', () => {
    const { workouts, skippedSets } = read(row(), row({ lift: 'Plank', weight: '', reps: '' }))
    expect(workouts[0]!.sets).toHaveLength(1)
    expect(skippedSets).toBe(1)
  })

  it('takes the unit from the header', () => {
    const result = parseHevy([HEADER.replace('weight_kg', 'weight_lbs'), row()].join('\n'))
    expect(result).toMatchObject({ ok: true, history: { unit: 'LB' } })
  })

  it('refuses a file from something else, or with nothing in it', () => {
    expect(parseHevy('Date,Workout Name\n1,2').ok).toBe(false)
    expect(parseHevy('').ok).toBe(false)
    expect(parseHevy(HEADER).ok).toBe(false)
  })
})

describe('writing the same layout', () => {
  const workouts: ImportedWorkoutInput[] = [
    {
      title: 'Push, "heavy"',
      startedAt: new Date('2026-09-05T23:30:00Z'),
      endedAt: null,
      sets: [
        { liftName: 'Bench', weight: 40, reps: 8, rir: null, isWarmup: true, isDropSet: false },
        { liftName: 'Bench', weight: 102.5, reps: 5, rir: 2, isWarmup: false, isDropSet: false },
        { liftName: 'Bench', weight: 77.5, reps: 6, rir: 0, isWarmup: false, isDropSet: true },
      ],
    },
  ]

  it('reads back as what was written', () => {
    const { timeZone } = Intl.DateTimeFormat().resolvedOptions()
    const result = parseHevy(formatHevy(workouts, 'LB', timeZone))
    expect(result).toEqual({ ok: true, history: { unit: 'LB', workouts, skippedSets: 0 } })
  })

  it('puts times on the clock it is given', () => {
    expect(formatHevy(workouts, 'KG', 'Asia/Dhaka')).toContain('"6 Sep 2026, 05:30"')
  })
})
