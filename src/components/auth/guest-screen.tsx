'use client'

import { useActionState } from 'react'
import { Button } from '@/components/ledger/button'
import { signInAsGuestAction } from '@/lib/auth/actions'
import { NO_AUTH_ERROR } from '@/lib/validation/auth'

/** The sign-in page of a demo, where there is no account to sign in to. */
export function GuestScreen({ notice }: { notice?: string | undefined }) {
  const [state, formAction, pending] = useActionState(signInAsGuestAction, NO_AUTH_ERROR)

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[420px] flex-col justify-center px-6">
      <p className="text-signal mt-13 mb-auto text-[11px] font-extrabold tracking-[0.3em] uppercase">
        Ledger
      </p>

      <h1 className="text-[30px] leading-[1.1] font-extrabold tracking-[-0.025em]">Try Ledger</h1>
      <p className="text-dim mt-2 mb-6 text-[13px] leading-[1.55]">
        A strength-training app that builds your plan, records every set and adapts to how it went.
        The demo opens with nine weeks of made-up training and a workout ready to start.
      </p>

      <form action={formAction}>
        <p className="text-warn mb-2.5 min-h-[16px] text-[11.5px]" role="status" aria-live="polite">
          {state.error ?? notice}
        </p>
        <Button type="submit" disabled={pending}>
          {pending ? 'Setting up your demo' : 'Try the demo'}
        </Button>
      </form>

      <p className="text-dim mt-4 mb-auto text-center text-[12.5px] leading-[1.55]">
        No email or password. The account is yours alone, so change anything you like. It is deleted
        after a day.
      </p>
    </main>
  )
}
