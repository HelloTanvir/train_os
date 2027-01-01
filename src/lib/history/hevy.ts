import type { ImportedWorkoutInput } from '@/lib/validation/history'
import { importedSetSchema } from '@/lib/validation/history'
import type { Unit } from '@/lib/validation/domain'
import { formatCsv, parseCsv } from './csv'

/**
 * Hevy's workout export, one row for each set. Ledger reads it and writes the same layout, so an
 * export can be read back here and by other tools that know Hevy's files.
 */
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

const MAX_TITLE = 200

export interface HevyHistory {
  /** The unit the file's weights are in. */
  unit: Unit
  workouts: ImportedWorkoutInput[]
  /** Sets with no reps, such as cardio and planks, or with numbers Ledger does not take. */
  skippedSets: number
}

export type HevyResult = { ok: true; history: HevyHistory } | { ok: false; reason: string }

/**
 * Times in the file are the clock on the wall with no time zone, so this has to run where the
 * user is: in their browser, not on the server.
 */
export function parseHevy(text: string): HevyResult {
  const [header = [], ...rows] = parseCsv(text)
  const columns = new Map(header.map((name, index) => [name.trim().toLowerCase(), index]))

  const unit: Unit = columns.has('weight_lbs') ? 'LB' : 'KG'
  const weightColumn = unit === 'LB' ? 'weight_lbs' : 'weight_kg'
  const required = ['start_time', 'exercise_title', 'reps', weightColumn]
  if (!required.every((name) => columns.has(name))) {
    return { ok: false, reason: 'That is not a Hevy workout export.' }
  }

  // Two rows with the same start are one workout: Hevy gives workouts no id.
  const workouts = new Map<number, ImportedWorkoutInput>()
  let skippedSets = 0

  for (const row of rows) {
    const read = (name: string) => row[columns.get(name) ?? -1]?.trim() ?? ''

    const startedAt = parseTime(read('start_time'))
    if (!startedAt) {
      return {
        ok: false,
        reason: `Ledger cannot read the date "${read('start_time')}". Set Hevy to English, export again and choose the new file.`,
      }
    }

    const type = read('set_type')
    const set = importedSetSchema.safeParse({
      liftName: read('exercise_title'),
      weight: Number(read(weightColumn)),
      reps: Number(read('reps')),
      rir: repsInReserve(read('rpe'), type),
      isWarmup: type === 'warmup',
      isDropSet: type === 'dropset',
    })
    if (!set.success) {
      skippedSets += 1
      continue
    }

    const workout = workouts.get(startedAt.getTime()) ?? {
      title: read('title').slice(0, MAX_TITLE),
      startedAt,
      endedAt: parseTime(read('end_time')),
      sets: [],
    }
    workout.sets.push(set.data)
    workouts.set(startedAt.getTime(), workout)
  }

  if (workouts.size === 0) return { ok: false, reason: 'There are no sets with reps in that file.' }
  return { ok: true, history: { unit, workouts: [...workouts.values()], skippedSets } }
}

/** Null when the file does not say. Halves round down, so a set is never credited with more. */
function repsInReserve(rpe: string, type: string): number | null {
  const value = Number(rpe)
  if (rpe !== '' && value >= 1 && value <= 10) return Math.floor(10 - value)
  return type === 'failure' ? 0 : null
}

/** "28 Mar 2025, 17:29", or "Mar 28, 2025, 5:29 PM" from a phone set to US English. */
function parseTime(text: string): Date | null {
  const dayFirst = /^(\d{1,2}) ([A-Za-z]{3})[a-z]* (\d{4}), (\d{1,2}):(\d{2})$/.exec(text)
  if (dayFirst) {
    const [, day, month, year, hour, minute] = dayFirst
    return localTime(year!, month!, day!, Number(hour), minute!)
  }

  const monthFirst = /^([A-Za-z]{3})[a-z]* (\d{1,2}), (\d{4}), (\d{1,2}):(\d{2})\s([AP])M$/i.exec(
    text,
  )
  if (monthFirst) {
    const [, month, day, year, hour, minute, half] = monthFirst
    const hours = (Number(hour) % 12) + (half!.toUpperCase() === 'P' ? 12 : 0)
    return localTime(year!, month!, day!, hours, minute!)
  }
  return null
}

function localTime(
  year: string,
  month: string,
  day: string,
  hours: number,
  minute: string,
): Date | null {
  const monthIndex = MONTHS.findIndex((name) => name.toLowerCase() === month.toLowerCase())
  const date = new Date(Number(year), monthIndex, Number(day), hours, Number(minute))
  const isReal = monthIndex >= 0 && date.getDate() === Number(day) && date.getMonth() === monthIndex
  return isReal ? date : null
}

/** The file for everything in `workouts`, with times on the clock of `timeZone`. */
export function formatHevy(
  workouts: readonly ImportedWorkoutInput[],
  unit: Unit,
  timeZone: string,
): string {
  const header = [
    'title',
    'start_time',
    'end_time',
    'description',
    'exercise_title',
    'superset_id',
    'exercise_notes',
    'set_index',
    'set_type',
    unit === 'LB' ? 'weight_lbs' : 'weight_kg',
    'reps',
    unit === 'LB' ? 'distance_miles' : 'distance_km',
    'duration_seconds',
    'rpe',
  ]
  const clock = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    day: 'numeric',
    month: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  })

  const rows = workouts.flatMap(({ title, startedAt, endedAt, sets }) => {
    const start = formatTime(startedAt, clock)
    const end = endedAt && formatTime(endedAt, clock)
    const counts = new Map<string, number>()

    return sets.map(({ liftName, isWarmup, isDropSet, weight, reps, rir }) => {
      const index = counts.get(liftName) ?? 0
      counts.set(liftName, index + 1)
      const type = isWarmup ? 'warmup' : isDropSet ? 'dropset' : 'normal'
      const rpe = rir === null ? null : 10 - rir
      return [
        ...[title, start, end, null, liftName, null, null, index, type],
        ...[weight, reps, null, null, rpe],
      ]
    })
  })
  return formatCsv([header, ...rows])
}

function formatTime(date: Date, clock: Intl.DateTimeFormat): string {
  const parts = new Map(clock.formatToParts(date).map(({ type, value }) => [type, value]))
  // Not the formatter's own month name, which is "Sept" in some versions.
  const month = MONTHS[Number(parts.get('month')) - 1]
  return `${Number(parts.get('day'))} ${month} ${parts.get('year')}, ${parts.get('hour')}:${parts.get('minute')}`
}
