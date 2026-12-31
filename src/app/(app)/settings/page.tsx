import type { Metadata } from 'next'
import { AccountSheet } from '@/components/app/account-sheet'
import { AppHeader } from '@/components/app/app-header'
import { PainfulLifts } from '@/components/app/painful-lifts'
import { RestPushToggle } from '@/components/app/rest-push-toggle'
import { StartOver } from '@/components/app/start-over'
import { TrainingHistory } from '@/components/app/training-history'
import { UnitForm } from '@/components/app/unit-form'
import { Card, CardLabel } from '@/components/ledger/card'
import { requireUser } from '@/lib/auth/guards'
import { getImportSummary } from '@/lib/db/history'
import { countWorkouts } from '@/lib/db/past-workouts'
import { getRememberedLifts } from '@/lib/db/programs'
import { restPushKey } from '@/lib/session/rest-push'

export const metadata: Metadata = { title: 'Settings · Ledger' }

export default async function SettingsPage() {
  const user = await requireUser()
  const publicKey = restPushKey()
  const [imported, painfulLifts, workouts] = await Promise.all([
    getImportSummary(user.id),
    getRememberedLifts(user.id),
    countWorkouts(user.id),
  ])

  return (
    <>
      <AppHeader eyebrow={user.email} title="Settings" action={<AccountSheet {...user} />} />

      <Card className="mt-4">
        <CardLabel>Units</CardLabel>
        <div className="mt-3">
          <UnitForm current={user.unitPreference} />
        </div>
      </Card>

      <Card id="painful-lifts" className="mt-4">
        <CardLabel>Lifts that hurt</CardLabel>
        <PainfulLifts lifts={painfulLifts} />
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

      <Card className="mt-4">
        <CardLabel>Start over</CardLabel>
        <StartOver userId={user.id} workouts={workouts} />
      </Card>
    </>
  )
}
