'use client'

import { useRouter } from 'next/navigation'
import { ConfirmButton } from '@/components/ledger/confirm-button'
import type { PastWorkout } from '@/lib/db/past-workouts'
import { deleteWorkoutAction } from '@/lib/session/actions'

export function DeleteWorkout({
  id,
  dayName,
  comesBack,
  namesPainfulLift,
}: Pick<PastWorkout, 'id' | 'dayName' | 'comesBack' | 'namesPainfulLift'>) {
  const router = useRouter()

  return (
    <ConfirmButton
      label="Delete workout"
      confirmLabel="Delete this workout"
      keepLabel="Keep it"
      onConfirm={async () => {
        await deleteWorkoutAction(id)
        router.replace('/insights/workouts')
      }}
    >
      This deletes every set in it. It cannot be undone.
      {comesBack && ` ${dayName} goes back to Today, so you can do it again.`}
      {namesPainfulLift &&
        ' You said a lift hurt here, and Ledger will stop avoiding that lift because of it.'}
    </ConfirmButton>
  )
}
