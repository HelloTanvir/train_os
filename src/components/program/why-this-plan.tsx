import { Card, CardLabel } from '@/components/ledger/card'
import { VolumeBars } from '@/components/program/volume-bars'
import type { ProgramReport } from '@/lib/validation/program-report'

/**
 * The reasoning behind a plan, folded away.
 *
 * Every word of it is worth having once and none of it is needed to train, so it waits behind one
 * tap rather than standing between the week and whoever came to look at it.
 */
export function WhyThisPlan({
  report,
  children,
}: {
  report: Pick<ProgramReport, 'splitName' | 'splitRationale' | 'ledger' | 'notes'>
  children?: React.ReactNode
}) {
  return (
    <Card>
      <details className="group">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between text-[14.5px] font-semibold">
          Why this plan
          <span
            aria-hidden
            className="text-dim transition-transform duration-300 group-open:rotate-45"
          >
            +
          </span>
        </summary>

        <div className="space-y-6 pt-3">
          <section>
            <CardLabel>{report.splitName}</CardLabel>
            <p className="text-dim mt-1.5 text-[12.5px] leading-[1.55]">{report.splitRationale}</p>
            <p className="text-dim mt-2 text-[12.5px] leading-[1.55]">
              Big lifts come first, while you are fresh, because whatever starts a workout gains the
              most strength. Supersets join two smaller lifts that do not tire each other, which
              gives the same work in less time.
            </p>
          </section>
          {children}
          {report.notes.length > 0 && (
            <section>
              <CardLabel>What was traded</CardLabel>
              <ul className="mt-1.5 space-y-2">
                {report.notes.map((note) => (
                  <li key={note.text} className="text-dim text-[12.5px] leading-[1.55]">
                    {note.text}
                  </li>
                ))}
              </ul>
            </section>
          )}
          <VolumeBars ledger={report.ledger} />
        </div>
      </details>
    </Card>
  )
}
