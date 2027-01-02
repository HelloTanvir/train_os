import type { Metadata } from 'next'
import Link from 'next/link'
import { AccountSheet } from '@/components/app/account-sheet'
import { AppHeader } from '@/components/app/app-header'
import { Card, CardLabel } from '@/components/ledger/card'
import { ChangeProgramSheet } from '@/components/program/change-sheet'
import { ConstraintsForm } from '@/components/program/constraints-form'
import { TrainingDaysSheet } from '@/components/program/training-days-sheet'
import { WeekStrip } from '@/components/program/week-strip'
import { WeekView } from '@/components/program/week-view'
import { WhyThisPlan } from '@/components/program/why-this-plan'
import { requireUser } from '@/lib/auth/guards'
import { listBlocks } from '@/lib/db/block-review'
import { getAvoidedIds } from '@/lib/db/lift-preferences'
import { getActiveProgram, getMuscleBudgets, getProgrammableCatalogue } from '@/lib/db/programs'
import { formatDate } from '@/lib/format'
import { nextScheduledSession, scheduleFor, trainingWeek } from '@/lib/program/schedule'
import { getProgramProgress } from '@/lib/db/sessions'
import { DEFAULT_CONSTRAINTS } from '@/lib/program/defaults'

export const metadata: Metadata = { title: 'Plan · Ledger' }

export default async function ProgramPage() {
  const user = await requireUser()
  const program = await getActiveProgram(user.id)

  if (!program) {
    const [catalogue, budgets, excludedExerciseIds] = await Promise.all([
      getProgrammableCatalogue(),
      getMuscleBudgets(),
      getAvoidedIds(user.id),
    ])

    return (
      <>
        <AppHeader
          eyebrow="No plan yet"
          title="Build your plan"
          action={<AccountSheet {...user} />}
        />
        <div className="mt-4">
          <p className="text-dim mb-4 text-[12.5px] leading-[1.55]">
            Pick a plan, then check the answers under it. What is already picked suits most people,
            so change only what is wrong.
          </p>
          <ConstraintsForm
            catalogue={catalogue}
            budgets={budgets}
            initial={{ ...DEFAULT_CONSTRAINTS, excludedExerciseIds }}
            initialTrainingDays={user.trainingDays}
          />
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

  return (
    <>
      <AppHeader
        eyebrow={`Week ${currentWeek} of ${program.weeks}`}
        title="Plan"
        action={
          <>
            <ChangeProgramSheet currentWeek={currentWeek} totalWeeks={program.weeks} />
            <AccountSheet {...user} />
          </>
        }
      />

      <div className="mt-4">
        <Card>
          <WeekView
            days={program.days}
            trainingDays={user.trainingDays}
            minutesPerDay={report?.estimatedMinutesPerDay}
            todayIndex={next?.dayIndex}
          />
          <TrainingDaysSheet count={program.days.length} current={user.trainingDays} />
        </Card>

        {report && (
          <WhyThisPlan report={report}>
            <section>
              <CardLabel>Reps to leave in the tank, week by week</CardLabel>
              <WeekStrip currentWeek={currentWeek} experience={program.constraints.experience} />
              <p className="text-dim text-[12.5px] leading-[1.55]">
                Each week you push a little closer to your limit. Week {program.weeks} is easy, with
                half the sets, and then the next block brings in some new lifts.
              </p>
            </section>
          </WhyThisPlan>
        )}

        <Card>
          <CardLabel>How each block went</CardLabel>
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
