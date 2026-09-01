import type { Metadata } from 'next'
import { AccountSheet } from '@/components/app/account-sheet'
import { AppHeader } from '@/components/app/app-header'
import { UnitForm } from '@/components/app/unit-form'
import { Card, CardLabel } from '@/components/ledger/card'
import { requireUser } from '@/lib/auth/guards'

export const metadata: Metadata = { title: 'Settings · Ledger' }

export default async function SettingsPage() {
  const user = await requireUser()

  return (
    <>
      <AppHeader eyebrow={user.email} title="Settings" action={<AccountSheet {...user} />} />

      <Card className="mt-4">
        <CardLabel>Units</CardLabel>
        <div className="mt-3">
          <UnitForm current={user.unitPreference} />
        </div>
      </Card>
    </>
  )
}
