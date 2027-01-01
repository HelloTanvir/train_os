import type { Metadata } from 'next'
import { AccountSheet } from '@/components/app/account-sheet'
import { AppHeader } from '@/components/app/app-header'
import { GymWeightsForm } from '@/components/app/gym-weights-form'
import { PainfulLifts } from '@/components/app/painful-lifts'
import { PasswordForm } from '@/components/app/password-form'
import { RestPushToggle } from '@/components/app/rest-push-toggle'
import { StartOver } from '@/components/app/start-over'
import { TrainingHistory } from '@/components/app/training-history'
import { UnitForm } from '@/components/app/unit-form'
import { Card, CardLabel } from '@/components/ledger/card'
import { AllowLift } from '@/components/library/avoid-lift'
import { requireUser } from '@/lib/auth/guards'
import { getGymWeights } from '@/lib/db/gym'
import { getImportSummary } from '@/lib/db/history'
import { isGuestEmail } from '@/lib/demo/guest-email'
import { getAvoidedLifts } from '@/lib/db/lift-preferences'
import { countWorkouts } from '@/lib/db/past-workouts'
import { getRememberedLifts } from '@/lib/db/programs'
import { restPushKey } from '@/lib/session/rest-push'

export const metadata: Metadata = { title: 'Settings · Ledger' }

export default async function SettingsPage() {
  const user = await requireUser()
  const isGuest = isGuestEmail(user.email)
  const publicKey = restPushKey()
  const [imported, painfulLifts, avoidedLifts, workouts, gym] = await Promise.all([
    getImportSummary(user.id),
    getRememberedLifts(user.id),
    getAvoidedLifts(user.id),
    countWorkouts(user.id),
    getGymWeights(user.id, user.unitPreference),
  ])

  return (
    <>
      <AppHeader
        eyebrow={isGuest ? 'Demo account' : user.email}
        title="Settings"
        action={<AccountSheet {...user} />}
      />

      <Card className="mt-4">
        <CardLabel>Units</CardLabel>
        <div className="mt-3">
          <UnitForm current={user.unitPreference} />
        </div>
      </Card>

      <Card id="gym-weights" className="mt-4">
        <CardLabel>Your gym’s weights</CardLabel>
        <GymWeightsForm key={user.unitPreference} saved={gym} unit={user.unitPreference} />
      </Card>

      <Card id="painful-lifts" className="mt-4">
        <CardLabel>Lifts that hurt</CardLabel>
        <PainfulLifts lifts={painfulLifts} />
      </Card>

      <Card className="mt-4">
        <CardLabel>Lifts you never want</CardLabel>
        {avoidedLifts.length === 0 ? (
          <p className="text-dim mt-2 text-[12px] leading-[1.5]">
            None. To leave a lift out for good, open it from Today or the exercise library and tap
            “Never give me this lift”.
          </p>
        ) : (
          <ul className="mt-1">
            {avoidedLifts.map(({ id, name }) => (
              <li
                key={id}
                className="border-line flex items-center justify-between gap-3 border-b py-2.5 text-[13px] font-semibold last:border-b-0"
              >
                {name}
                <AllowLift exerciseId={id} name={name} />
              </li>
            ))}
          </ul>
        )}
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

      {/* A guest never had a password to change. */}
      {!isGuest && (
        <Card className="mt-4">
          <CardLabel>Password</CardLabel>
          <PasswordForm email={user.email} />
        </Card>
      )}

      <Card className="mt-4">
        <CardLabel>Start over</CardLabel>
        <StartOver userId={user.id} workouts={workouts} />
      </Card>
    </>
  )
}
