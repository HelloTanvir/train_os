import { CardLabel } from '@/components/ledger/card'
import { humanise } from '@/lib/format'
import type { SlotRole } from '@/lib/validation/domain'

export interface ViewSlot {
  role: SlotRole
  targetSets: number
  repRangeLow: number
  repRangeHigh: number
  supersetGroup: string | null
  exercise: { slug: string; name: string; primaryMuscle: string; movementPattern: string | null }
}

export interface ViewDay {
  dayIndex: number
  name: string
  slots: ViewSlot[]
}

const ROLE_LABEL: Record<SlotRole, string> = {
  ANCHOR: 'Anchor · compound',
  SECONDARY: 'Secondary',
  ISOLATION: 'Isolation',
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
  restDays,
  todayIndex,
  minutesPerDay,
}: {
  days: readonly ViewDay[]
  restDays: number
  todayIndex?: number
  minutesPerDay?: readonly number[]
}) {
  return (
    <div>
      <CardLabel>The week</CardLabel>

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
                  {isToday ? ' · today' : ''}
                </span>
                <span className="text-faint mt-0.5 block text-[10px]">{muscles.join(' · ')}</span>
              </span>
              <span className="text-dim flex-none font-mono text-[10.5px]">
                {sets} sets{minutes ? ` · ${minutes}m` : ''}
              </span>
            </summary>

            <div className="pt-0.5 pb-3">
              {day.slots.map((slot) => (
                <div
                  key={`${slot.exercise.slug}-${slot.role}-${slot.targetSets}`}
                  className={`grid grid-cols-[1fr_auto] items-baseline gap-2.5 py-1.5 ${
                    slot.supersetGroup ? 'border-ok border-l-2 pl-2.5' : ''
                  }`}
                >
                  <div>
                    <div className="text-[12.5px]">{slot.exercise.name}</div>
                    <div className="text-faint mt-0.5 text-[8.5px] tracking-[0.09em] uppercase">
                      {ROLE_LABEL[slot.role]}
                      {slot.exercise.movementPattern
                        ? ` · ${humanise(slot.exercise.movementPattern).toLowerCase()}`
                        : ''}
                      {slot.supersetGroup ? ' · paired' : ''}
                    </div>
                  </div>
                  <div className="text-dim font-mono text-[10.5px]">
                    {slot.targetSets} × {slot.repRangeLow}-{slot.repRangeHigh}
                  </div>
                </div>
              ))}
            </div>
          </details>
        )
      })}

      {Array.from({ length: restDays }, (_, index) => (
        <div key={`rest-${index}`} className="border-line border-b py-3 last:border-b-0">
          <span className="text-faint text-sm">Rest</span>
        </div>
      ))}
    </div>
  )
}
