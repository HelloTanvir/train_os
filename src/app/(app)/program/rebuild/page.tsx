import type { Metadata } from 'next'
import Link from 'next/link'
import { ConstraintsForm } from '@/components/program/constraints-form'
import { requireUser } from '@/lib/auth/guards'
import { getBlockToReplace } from '@/lib/db/carried-sets'
import { getActiveProgram, getMuscleBudgets, getProgrammableCatalogue } from '@/lib/db/programs'
import { DEFAULT_CONSTRAINTS } from '@/lib/program/defaults'

export const metadata: Metadata = { title: 'Rebuild · Ledger' }

/**
 * The rebuild path. Opens on the constraints the current block was built from, so a user
 * changing one thing does not have to re-enter the others.
 */
export default async function RebuildPage() {
  const user = await requireUser()
  const [program, catalogue, budgets] = await Promise.all([
    getActiveProgram(user.id),
    getProgrammableCatalogue(),
    getMuscleBudgets(),
  ])

  const replacing = program && {
    programId: program.id,
    block: await getBlockToReplace(user.id, program),
  }

  return (
    <>
      <div className="border-line bg-ink sticky top-0 z-10 -mx-5 border-b px-5 pt-4 pb-2.5">
        <Link href="/program" className="text-dim text-xs">
          ← Program
        </Link>
        <h1 className="mt-1 text-xl font-extrabold tracking-[-0.02em]">Rebuild the block</h1>
      </div>

      <div className="mt-4">
        <p className="text-dim mb-4 text-[12.5px] leading-[1.55]">
          This archives the current block and starts a new one. Your anchors stay wherever your
          answers still allow them, and the accessories rotate, with their sets adjusted by how hard
          your workouts felt. Everything you have logged stays where it is.
        </p>
        <ConstraintsForm
          catalogue={catalogue}
          budgets={budgets}
          initial={program?.constraints ?? DEFAULT_CONSTRAINTS}
          {...(replacing && { replacing })}
        />
      </div>
    </>
  )
}
