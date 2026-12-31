'use client'

import Link from 'next/link'
import { useActionState } from 'react'
import { Button } from '@/components/ledger/button'
import { Field } from '@/components/ledger/field'
import { signInAction, signInWithGoogleAction, signUpAction } from '@/lib/auth/actions'
import { NO_AUTH_ERROR, type AuthFormState } from '@/lib/validation/auth'

interface AuthScreenProps {
  mode: 'sign-in' | 'sign-up'
  /** Set when the user arrived here because they were turned away, not because they asked. */
  notice?: string | undefined
}

const COPY = {
  'sign-in': {
    heading: 'Welcome back',
    sub: 'Pick up where you left off — the session you started is still waiting.',
    submit: 'Sign in',
    swapPrompt: 'No account yet?',
    swapAction: 'Create one',
    swapHref: '/sign-up',
  },
  'sign-up': {
    heading: 'Set up your account',
    sub: 'Free to join. Your programs and history sync across every device you sign in on.',
    submit: 'Create account',
    swapPrompt: 'Already have an account?',
    swapAction: 'Sign in',
    swapHref: '/sign-in',
  },
} as const

export function AuthScreen({ mode, notice }: AuthScreenProps) {
  const isSignUp = mode === 'sign-up'
  const copy = COPY[mode]

  const [state, formAction, pending] = useActionState<AuthFormState, FormData>(
    isSignUp ? signUpAction : signInAction,
    NO_AUTH_ERROR,
  )
  const [googleState, googleAction, googlePending] = useActionState<AuthFormState, FormData>(
    signInWithGoogleAction,
    NO_AUTH_ERROR,
  )

  const message = state.error ?? googleState.error ?? notice ?? null

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[420px] flex-col justify-center px-6">
      <p className="text-signal mt-13 mb-auto text-[11px] font-extrabold tracking-[0.3em] uppercase">
        Ledger
      </p>

      <h1 className="text-[30px] leading-[1.1] font-extrabold tracking-[-0.025em]">
        {copy.heading}
      </h1>
      <p className="text-dim mt-2 mb-6 text-[13px] leading-[1.55]">{copy.sub}</p>

      <form action={formAction} noValidate>
        <Field
          id="email"
          name="email"
          label="Email"
          type="email"
          inputMode="email"
          autoComplete="email"
          placeholder="you@example.com"
          required
        />
        <Field
          id="password"
          name="password"
          label="Password"
          type="password"
          autoComplete={isSignUp ? 'new-password' : 'current-password'}
          placeholder={isSignUp ? 'At least 8 characters' : '••••••••'}
          required
        />
        {isSignUp && (
          <Field
            id="displayName"
            name="displayName"
            label="Name"
            autoComplete="name"
            placeholder="What should we call you?"
            required
          />
        )}

        <p
          className="text-warn my-0.5 mb-2.5 min-h-[16px] text-[11.5px]"
          role="status"
          aria-live="polite"
        >
          {message}
        </p>

        <Button type="submit" disabled={pending}>
          {pending ? 'One moment' : copy.submit}
        </Button>
      </form>

      <div className="text-faint my-4 flex items-center gap-3 text-[10px] tracking-[0.14em] uppercase before:h-px before:flex-1 before:bg-current/25 before:content-[''] after:h-px after:flex-1 after:bg-current/25 after:content-['']">
        or
      </div>

      <form action={googleAction}>
        <Button type="submit" variant="ghost" className="normal-case" disabled={googlePending}>
          <span className="font-extrabold">G</span> Continue with Google
        </Button>
      </form>

      {!isSignUp && (
        <details className="text-dim mt-5 text-center text-[12.5px] leading-[1.55]">
          <summary className="cursor-pointer py-1.5">Forgot your password?</summary>
          Whoever runs this Ledger can set a new one. On your own computer, that is{' '}
          <code className="text-bone font-mono text-[11.5px]">deploy/ledger.sh password</code> in
          the folder Ledger is installed from. Your workouts stay.
        </details>
      )}

      <p className="text-dim mt-auto py-6 text-center text-[12.5px]">
        {copy.swapPrompt}{' '}
        <Link href={copy.swapHref} className="text-signal font-bold">
          {copy.swapAction}
        </Link>
      </p>
    </main>
  )
}
