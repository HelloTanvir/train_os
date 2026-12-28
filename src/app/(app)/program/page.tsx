import type { Metadata } from 'next'
import Link from 'next/link'
import { AccountSheet } from '@/components/app/account-sheet'
import { AppHeader } from '@/components/app/app-header'
import { Card, CardLabel } from '@/components/ledger/card'
import { ChangeProgramSheet } from '@/components/program/change-sheet'
import { ConstraintsForm } from '@/components/program/constraints-form'
import { VolumeBars } from '@/components/program/volume-bars'
import { WeekStrip } from '@/components/program/week-strip'
import { WeekView } from '@/components/program/week-view'
import { requireUser } from '@/lib/auth/guards'
import { listBlocks } from '@/lib/db/block-review'
import { getActiveProgram, getMuscleBudgets, getProgrammableCatalogue } from '@/lib/db/programs'
import { formatDate } from '@/lib/format'
import { weekPrescription } from '@/lib/program/progression'
import { nextScheduledSession, scheduleFor, trainingWeek } from '@/lib/program/schedule'
import { getProgramProgress } from '@/lib/db/sessions'
import { DEFAULT_CONSTRAINTS } from '@/lib/program/defaults'

export const metadata: Metadata = { title: 'Program · Ledger' }

export default async function ProgramPage() {
  const user = await requireUser()
  const program = await getActiveProgram(user.id)

  if (!program) {
    const [catalogue, budgets] = await Promise.all([getProgrammableCatalogue(), getMuscleBudgets()])

    return (
      <>
        <AppHeader
          eyebrow="No block yet"
          title="Build your program"
          action={<AccountSheet {...user} />}
        />
        <div className="mt-4">
          <p className="text-dim mb-4 text-[12.5px] leading-[1.55]">
            Five answers and Ledger builds the block. Everything below updates as you change them,
            so you can see the trade before you commit to it.
          </p>
          <ConstraintsForm catalogue={catalogue} budgets={budgets} initial={DEFAULT_CONSTRAINTS} />
        </div>
      </>
    )
  }

  const report = program.report

  // Which day is next, so the week list can mark it. Without it every row rendered
  // identically and the page could not answer the question it exists to answer.
  const [progress, blocks] = await Promise.all([
    getProgramProgress(user.id, program.rootProgramId),
    listBlocks(user.id),
  ])
  const schedule = scheduleFor(program, progress)
  const next = nextScheduledSession(schedule)
  const currentWeek = trainingWeek(schedule)
  const week = weekPrescription(currentWeek, program.constraints.experience)

  return (
    <>
      <AppHeader
        eyebrow={`Week ${currentWeek} of ${program.weeks} · ${week.label}`}
        title="Program"
        action={
          <>
            <ChangeProgramSheet currentWeek={currentWeek} totalWeeks={program.weeks} />
            <AccountSheet {...user} />
          </>
        }
      />

      <div className="mt-4">
        <Card>
          <CardLabel>{program.name}</CardLabel>
          <WeekStrip currentWeek={currentWeek} experience={program.constraints.experience} />
          <p className="text-faint text-[11px] leading-[1.5]">
            Load stays, effort climbs. Week {program.weeks} halves the volume, then the next block
            rotates accessories.
          </p>
        </Card>

        {report && (
          <Card>
            <CardLabel>Split chosen for you</CardLabel>
            <p className="mt-1.5 mb-1.5 text-lg font-extrabold">{report.splitName}</p>
            <p className="text-dim text-[12.5px] leading-[1.55]">{report.splitRationale}</p>
          </Card>
        )}

        <Card>
          <WeekView
            days={program.days}
            restDays={7 - program.days.length}
            minutesPerDay={report?.estimatedMinutesPerDay}
            todayIndex={next?.dayIndex}
          />
        </Card>

        {report && (
          <>
            <Card>
              <VolumeBars ledger={report.ledger} />
            </Card>

            <Card>
              <CardLabel>Engine notes</CardLabel>
              <ul className="mt-1.5 space-y-2">
                {report.notes.map((note) => (
                  <li key={note.text} className="text-dim text-[12.5px] leading-[1.55]">
                    {note.text}
                  </li>
                ))}
              </ul>
            </Card>
          </>
        )}

        <Card>
          <CardLabel>What changed, block by block</CardLabel>
          <ul className="mt-1">
            {blocks.map((block) => (
              <li key={block.rootProgramId} className="border-line border-b last:border-b-0">
                <Link
                  href={`/program/blocks/${block.rootProgramId}`}
                  className="flex items-center justify-between gap-2.5 py-3 text-sm font-semibold"
                >
                  {block.name}
                  <span className="text-dim flex-none text-[10.5px] font-normal">
                    {block.rootProgramId === program.rootProgramId
                      ? 'So far'
                      : formatDate(block.startedAt)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </>
  )
}
