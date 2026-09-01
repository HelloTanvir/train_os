import { CardLabel } from '@/components/ledger/card'
import { humanise, formatSets } from '@/lib/format'
import type { ProgramReport } from '@/lib/validation/program-report'

/** The widest weekly set count the bars scale against. Nothing sensible goes past this. */
const SCALE_MAX = 30

/**
 * Weekly sets per muscle, with direct and assisted volume drawn separately.
 *
 * They are drawn apart because they are not the same thing. A chest day gives the triceps
 * real work, but a bar that merges the two would let a program look like it covers the
 * triceps when nothing in the week trains them directly.
 *
 * The opacities are measured, not chosen. WCAG 1.4.11 asks for 3:1 on graphics that carry
 * meaning: the assisted-volume bar was at 35% and read 2.23:1 against its own track, and the
 * target marker at 55% read 1.77:1 where it crossed the filled bar — the single most
 * important mark on the chart, invisible exactly where it mattered. 50% gives the bar 3.24:1,
 * and the marker is now solid and overhangs the track top and bottom, so some of it is always
 * against the card rather than against the fill.
 */
export function VolumeBars({ ledger }: { ledger: ProgramReport['ledger'] }) {
  return (
    <div>
      <CardLabel>Weekly sets per muscle</CardLabel>
      <p className="text-faint mt-1.5 text-[11px] leading-[1.5]">
        The line is the target. Compounds count half a set toward the muscles they assist.
      </p>

      <div className="mt-3">
        {ledger.rows.map((row) => {
          const width = (value: number) => `${Math.min((value / SCALE_MAX) * 100, 100)}%`
          return (
            <div key={row.muscle} className="my-3">
              <div className="mb-1.5 flex justify-between gap-2.5 text-xs">
                <span>
                  {humanise(row.muscle)}
                  {row.isPriority && (
                    <span className="text-signal ml-1.5 text-[8.5px] tracking-[0.1em]">
                      PRIORITY
                    </span>
                  )}
                </span>
                <b className="text-dim font-mono text-[10.5px] font-normal">
                  {formatSets(row.total)} / {row.target}
                  {row.isShort ? ' · short' : ''}
                </b>
              </div>

              <div className="bg-raise relative h-[9px] overflow-hidden rounded-[5px]">
                <div
                  className="bg-signal/50 absolute inset-y-0 left-0 rounded-[5px]"
                  style={{ width: width(row.total) }}
                />
                <div
                  className={`absolute inset-y-0 left-0 rounded-[5px] ${row.isShort ? 'bg-dim' : 'bg-signal'}`}
                  style={{ width: width(row.direct) }}
                />
                <div
                  className="bg-bone absolute -top-[3px] -bottom-[3px] w-[2px]"
                  style={{ left: width(row.target) }}
                />
              </div>
            </div>
          )
        })}
      </div>

      <div className="text-faint mt-3 flex gap-3 text-[9px]">
        <span>
          <i className="bg-signal mr-1.5 inline-block size-[9px] rounded-[2px] align-[-1px]" />
          direct
        </span>
        <span>
          <i className="bg-signal/50 mr-1.5 inline-block size-[9px] rounded-[2px] align-[-1px]" />
          from compounds
        </span>
        <span>
          <i className="bg-bone mr-1.5 inline-block size-[9px] rounded-[2px] align-[-1px]" />
          target
        </span>
      </div>
    </div>
  )
}
