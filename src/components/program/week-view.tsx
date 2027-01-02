import { CardLabel } from '@/components/ledger/card'
import { SeriesFrame, SeriesMark } from '@/components/ledger/series'
import { humanise, joinNames } from '@/lib/format'
import { groupSeries } from '@/lib/program/series'
import { inWeekOrder, weekdayName } from '@/lib/program/training-days'
import type { SlotRole } from '@/lib/validation/domain'

export interface ViewSlot {
  role: SlotRole
  targetSets: number
  repRangeLow: number
  repRangeHigh: number
  supersetGroup: string | null
  hasDropSet: boolean
  exercise: { slug: string; name: string; primaryMuscle: string; movementPattern: string | null }
}

export interface ViewDay {
  dayIndex: number
  name: string
  slots: ViewSlot[]
}

/**
 * The week, one collapsible day at a time.
 *
 * Native `<details>` rather than a state hook: it is a disclosure, the browser already does
 * disclosures correctly including the keyboard and the screen reader, and it costs no
 * JavaScript on a page the user opens between sets.
 */
export function WeekView({
  days,
  trainingDays,
  todayIndex,
  minutesPerDay,
}: {
  days: readonly ViewDay[]
  /** Weekdays, Sunday as 0. Empty when the user trains whenever it suits them. */
  trainingDays: readonly number[]
  todayIndex?: number
  minutesPerDay?: readonly number[]
}) {
  const restDays = 7 - days.length

  return (
    <div>
      <CardLabel>Your week. Tap a day to see its lifts</CardLabel>

      {days.map((day) => {
        const sets = day.slots.reduce((total, slot) => total + slot.targetSets, 0)
        const muscles = [...new Set(day.slots.map((slot) => humanise(slot.exercise.primaryMuscle)))]
        const isToday = day.dayIndex === todayIndex
        const minutes = minutesPerDay?.[day.dayIndex]

        return (
          <details key={day.dayIndex} className="border-line border-b last:border-b-0">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-2.5 py-3">
              <span>
                <span className={`block text-sm font-semibold ${isToday ? 'text-signal' : ''}`}>
                  {day.name}
                  {isToday ? ' · next' : ''}
                </span>
                <span className="text-dim mt-0.5 block text-[11px]">{muscles.join(' · ')}</span>
              </span>
              <span className="text-dim flex-none font-mono text-[10.5px]">
                {sets} sets{minutes ? ` · ${minutes}m` : ''}
              </span>
            </summary>

            <div className="pt-0.5 pb-3">
              {groupSeries(day.slots).map(({ name, lifts }) => (
                <SeriesFrame key={lifts[0]?.mark} name={name}>
                  {lifts.map(({ slot, mark }) => (
                    <div key={mark} className="flex items-baseline gap-1 py-1.5">
                      <SeriesMark mark={mark} />
                      <div className="flex-1">
                        <div className="text-[13.5px]">{slot.exercise.name}</div>
                        <div className="text-dim mt-0.5 text-[11px]">
                          {slot.role === 'ANCHOR' ? 'Main lift · ' : ''}
                          {humanise(slot.exercise.primaryMuscle)}
                          {slot.hasDropSet ? ' · drop set' : ''}
                        </div>
                      </div>
                      <div className="text-dim font-mono text-[10.5px]">
                        {slot.targetSets} × {slot.repRangeLow}-{slot.repRangeHigh}
                      </div>
                    </div>
                  ))}
                </SeriesFrame>
              ))}
            </div>
          </details>
        )
      })}

      <p className="text-dim pt-3 text-[12.5px]">
        {trainingDays.length > 0
          ? `You train on ${joinNames(inWeekOrder(trainingDays).map(weekdayName))}.`
          : `${restDays} rest ${restDays === 1 ? 'day' : 'days'}, wherever they suit you.`}
      </p>
    </div>
  )
}
