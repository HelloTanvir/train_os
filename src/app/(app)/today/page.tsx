import type { Metadata } from 'next'
import { AccountSheet } from '@/components/app/account-sheet'
import { AppHeader } from '@/components/app/app-header'
import { Card, CardLabel } from '@/components/ledger/card'
import { requireUser } from '@/lib/auth/guards'

export const metadata: Metadata = { title: 'Today · Ledger' }

export default async function TodayPage() {
  const user = await requireUser()

  return (
    <>
      <AppHeader eyebrow="No block yet" title="Today" action={<AccountSheet {...user} />} />

      <Card className="mt-4">
        <CardLabel>Nothing scheduled</CardLabel>
        <p className="text-dim mt-1.5 text-[12.5px] leading-[1.55]">
          Tell Ledger how many days you can train, how long you have and what equipment you actually
          have, and it will build the block from there.
        </p>
      </Card>
    </>
  )
}
