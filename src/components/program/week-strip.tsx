import { blockWeeks, type WeekPrescription } from '@/lib/program/progression'
import type { Experience } from '@/lib/validation/domain'

const effort = ({ rirLow, rirHigh }: WeekPrescription) =>
  rirLow === rirHigh ? rirHigh : `${rirLow}-${rirHigh}`

/**
 * The block at a glance: effort climbing week by week, then the deload.
 *
 * Shows the whole ramp rather than just the current week, because the reason this week is
 * harder than the last one is only visible next to the weeks either side of it.
 *
 * Past, future and deload cells all use --dim rather than a faded version of the inherited
 * colour. `text-current/40` came out at 3.25:1 against --raise, which fails AA — and an
 * opacity utility hides that, because the token it is derived from passes.
 */
export function WeekStrip({
  currentWeek,
  experience,
}: {
  currentWeek: number
  experience: Experience
}) {
  return (
    <div className="my-3 flex gap-1">
      {blockWeeks(experience).map((week) => {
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
                  ? 'border-line text-dim border-dashed bg-transparent'
                  : isPast
                    ? 'bg-raise text-dim border-transparent'
                    : 'bg-raise text-dim border-transparent'
            }`}
          >
            {week.isDeload ? 'Easy' : effort(week)}
          </span>
        )
      })}
    </div>
  )
}
