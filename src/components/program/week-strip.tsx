import { blockWeeks } from '@/lib/program/progression'

/**
 * The block at a glance: effort climbing week by week, then the deload.
 *
 * Shows the whole ramp rather than just the current week, because the reason this week is
 * harder than the last one is only visible next to the weeks either side of it.
 */
export function WeekStrip({ currentWeek }: { currentWeek: number }) {
  return (
    <div className="my-3 flex gap-1">
      {blockWeeks().map((week) => {
        const isPast = week.weekIndex < currentWeek
        const isNow = week.weekIndex === currentWeek

        return (
          <span
            key={week.weekIndex}
            title={`Week ${week.weekIndex}`}
            className={`flex h-[25px] flex-1 items-center justify-center rounded-[5px] border font-mono text-[9.5px] ${
              isNow
                ? 'border-signal text-signal bg-raise'
                : week.isDeload
                  ? 'border-line border-dashed bg-transparent text-current/40'
                  : isPast
                    ? 'bg-raise text-dim border-transparent'
                    : 'bg-raise border-transparent text-current/40'
            }`}
          >
            {week.isDeload ? 'DL' : week.label.replace(' RIR', '')}
          </span>
        )
      })}
    </div>
  )
}
