'use client'

import { useState } from 'react'
import { CardLabel } from '@/components/ledger/card'
import type { ChartSeries } from '@/lib/insights/chart-series'
import type { Unit } from '@/lib/validation/domain'

const WIDTH = 340
const HEIGHT = 140
const PADDING = 8

const BODY_WEIGHT_NOTE = {
  COUNTED: ' Your body weight is included.',
  UNKNOWN: ' Only the added weight counts until you log your body weight below.',
}

/**
 * Estimated max over recent sessions.
 *
 * Hand-drawn SVG rather than a charting library. It is one polyline over at most a dozen
 * points; a library would ship tens of kilobytes to a phone in a gym to draw a line this
 * component draws in fifteen.
 */
export function E1rmChart({ series, unit }: { series: ChartSeries[]; unit: Unit }) {
  const [selectedId, setSelectedId] = useState(series[0]?.exerciseId ?? '')
  const selected = series.find((entry) => entry.exerciseId === selectedId) ?? series[0]

  if (!selected || selected.points.length < 2) {
    return (
      <div>
        <CardLabel>Your strength</CardLabel>
        <p className="text-dim mt-1.5 text-[12.5px] leading-[1.55]">
          Do the same lift in two workouts and its line appears here.
        </p>
      </div>
    )
  }

  const values = selected.points.map((point) => point.e1rm)
  const min = Math.min(...values) - 3
  const max = Math.max(...values) + 3
  const span = Math.max(max - min, 1)

  const coordinates = selected.points.map((point, index) => [
    PADDING + (index * (WIDTH - PADDING * 2)) / Math.max(selected.points.length - 1, 1),
    HEIGHT - PADDING - ((point.e1rm - min) / span) * (HEIGHT - PADDING * 2),
  ])

  const line = coordinates
    .map(([x, y], index) => `${index === 0 ? 'M' : 'L'} ${x?.toFixed(1)} ${y?.toFixed(1)}`)
    .join(' ')

  const first = values[0] ?? 0
  const last = values[values.length - 1] ?? 0
  const delta = Math.round(last - first)

  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-1.5">
        {series.map((entry) => (
          <button
            key={entry.exerciseId}
            type="button"
            aria-pressed={entry.exerciseId === selected.exerciseId}
            onClick={() => setSelectedId(entry.exerciseId)}
            className={`bg-raise rounded-full border px-2.5 py-1.5 text-[11px] ${
              entry.exerciseId === selected.exerciseId
                ? 'border-signal text-signal'
                : 'border-line text-dim'
            }`}
          >
            {entry.name}
          </button>
        ))}
      </div>

      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        width="100%"
        role="img"
        aria-label={`${selected.name}: estimated max from ${Math.round(first)} to ${Math.round(last)} ${unit.toLowerCase()} across ${values.length} sessions`}
      >
        <path
          d={`${line} L ${coordinates[coordinates.length - 1]?.[0]?.toFixed(1)} ${HEIGHT} L ${coordinates[0]?.[0]?.toFixed(1)} ${HEIGHT} Z`}
          fill="var(--signal)"
          opacity="0.07"
        />
        <path
          d={line}
          fill="none"
          stroke="var(--signal)"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {coordinates.map(([x, y], index) => (
          <circle
            key={selected.points[index]?.date ?? index}
            cx={x?.toFixed(1)}
            cy={y?.toFixed(1)}
            r="2.5"
            fill="var(--ink)"
            stroke="var(--signal)"
            strokeWidth="1.5"
          />
        ))}
      </svg>

      <div className="mt-3 flex gap-6">
        <div>
          <CardLabel>Now</CardLabel>
          <b className="block font-mono text-lg tabular-nums">
            {Math.round(last)} {unit.toLowerCase()}
          </b>
        </div>
        <div>
          <CardLabel>Change</CardLabel>
          <b
            className={`block font-mono text-lg tabular-nums ${delta >= 0 ? 'text-signal' : 'text-warn'}`}
          >
            {delta >= 0 ? '+' : ''}
            {delta} {unit.toLowerCase()}
          </b>
        </div>
      </div>

      <p className="text-faint mt-2 text-[11px] leading-[1.5]">
        The most you could probably lift once, worked out from your best set. Not a tested max.
        {selected.bodyWeight && BODY_WEIGHT_NOTE[selected.bodyWeight]}
      </p>
    </div>
  )
}
