'use client'

import { useActionState } from 'react'
import { Button } from '@/components/ledger/button'
import { Field } from '@/components/ledger/field'
import { changePasswordAction, type PasswordChangeState } from '@/lib/auth/actions'

const INITIAL: PasswordChangeState = { error: null, changed: false }

export function PasswordForm({ email }: { email: string }) {
  const [state, formAction, pending] = useActionState(changePasswordAction, INITIAL)

  return (
    <details className="group">
      <summary className="mt-2 cursor-pointer py-2 text-[13px] font-semibold">
        Change password
      </summary>
      <form action={formAction} className="mt-2">
        {/* Password managers save the new password against the account this names. */}
        <input type="text" name="username" autoComplete="username" value={email} readOnly hidden />
        <Field
          id="current-password"
          name="current"
          label="Current password"
          type="password"
          autoComplete="current-password"
          required
        />
        <Field
          id="new-password"
          name="next"
          label="New password"
          type="password"
          autoComplete="new-password"
          minLength={8}
          placeholder="At least 8 characters"
          required
        />
        <p
          className={`my-2 text-[12px] leading-[1.5] ${state.changed ? 'text-ok' : 'text-warn'}`}
          role="status"
        >
          {state.changed ? 'Password changed. Your other devices are signed out.' : state.error}
        </p>
        <Button type="submit" disabled={pending}>
          {pending ? 'One moment' : 'Change password'}
        </Button>
      </form>
    </details>
  )
}
