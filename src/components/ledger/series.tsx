import type { ReactNode } from 'react'
import type { Series } from '@/lib/program/series'
import { cn } from '@/lib/utils'

/**
 * The frame around lifts done together: their name, how to do them, and one line down the side.
 * A lift by itself gets no frame.
 *
 * `isSplit` is for a group done one lift at a time today. It stays in place and only loses its name.
 */
export function SeriesFrame({
  name,
  isSplit = false,
  className,
  children,
}: {
  name: Series<unknown>['name']
  isSplit?: boolean
  className?: string
  children: ReactNode
}) {
  if (name === null) return <div data-series>{children}</div>

  const title = isSplit ? 'One at a time today' : name
  return (
    <div
      data-series
      role="group"
      aria-label={title}
      className={cn('my-2 border-l-2 pl-3', isSplit ? 'border-line' : 'border-ok', className)}
    >
      <p className="flex flex-wrap items-baseline justify-between gap-x-2.5 pt-1 pb-1.5">
        <span className={`text-[12.5px] font-bold ${isSplit ? 'text-dim' : 'text-ok'}`}>
          {title}
        </span>
        {!isSplit && (
          <span className="text-dim text-[11.5px]">One set of each in turn, then rest</span>
        )}
      </p>
      {children}
    </div>
  )
}

/**
 * A lift's place in the workout. Hidden from a screen reader, which hears the frame's name and the
 * lifts in order.
 */
export function SeriesMark({ mark }: { mark: string }) {
  return (
    <span
      aria-hidden
      className={`w-6 flex-none font-mono text-[12.5px] font-semibold ${
        mark.length > 1 ? 'text-ok' : 'text-dim'
      }`}
    >
      {mark}
    </span>
  )
}
