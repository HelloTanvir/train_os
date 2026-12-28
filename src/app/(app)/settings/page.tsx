import type { Metadata } from 'next'
import { AccountSheet } from '@/components/app/account-sheet'
import { AppHeader } from '@/components/app/app-header'
import { RestPushToggle } from '@/components/app/rest-push-toggle'
import { TrainingHistory } from '@/components/app/training-history'
import { UnitForm } from '@/components/app/unit-form'
import { Card, CardLabel } from '@/components/ledger/card'
import { requireUser } from '@/lib/auth/guards'
import { getImportSummary } from '@/lib/db/history'
import { restPushKey } from '@/lib/session/rest-push'

export const metadata: Metadata = { title: 'Settings · Ledger' }

export default async function SettingsPage() {
  const user = await requireUser()
  const publicKey = restPushKey()
  const imported = await getImportSummary(user.id)

  return (
    <>
      <AppHeader eyebrow={user.email} title="Settings" action={<AccountSheet {...user} />} />

      <Card className="mt-4">
        <CardLabel>Units</CardLabel>
        <div className="mt-3">
          <UnitForm current={user.unitPreference} />
        </div>
      </Card>

      <Card className="mt-4">
        <CardLabel>Training history</CardLabel>
        <TrainingHistory imported={imported} />
      </Card>

      {publicKey && (
        <Card className="mt-4">
          <CardLabel>Rest alert on a locked phone</CardLabel>
          <RestPushToggle publicKey={publicKey} />
        </Card>
      )}
    </>
  )
}
