'use server'

import { redirect } from 'next/navigation'
import { provisionUser } from '@/lib/db/users'
import { createGuest, deleteExpiredGuests, isGuestDemo } from '@/lib/demo/guest'
import { clientEnv } from '@/lib/env/client'
import { serverEnv } from '@/lib/env/server'
import {
  credentialsSchema,
  firstIssue,
  passwordChangeSchema,
  signUpSchema,
  type AuthFormState,
} from '@/lib/validation/auth'
import { BLOCKED_PATH, requireUser } from './guards'
import { displayNameFromMetadata } from './session'
import { createSupabaseWriterClient } from './supabase-server'

const AFTER_SIGN_IN = '/today'

export async function signInAction(
  _previous: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const parsed = credentialsSchema.safeParse({
    email: formData.get('email'),
    password: formData.get('password'),
  })
  if (!parsed.success) return { error: firstIssue(parsed.error) }

  const supabase = await createSupabaseWriterClient()
  const { data, error } = await supabase.auth.signInWithPassword(parsed.data)

  if (error || !data.user?.email) {
    return { error: 'That email and password do not match an account.' }
  }

  // With email confirmation on, this is the first time the account has a session, so the name
  // typed at sign-up is only in the auth metadata.
  const user = await provisionUser(
    {
      id: data.user.id,
      email: data.user.email,
      displayName: displayNameFromMetadata(data.user.user_metadata ?? {}),
    },
    serverEnv().SUPER_ADMIN_EMAIL,
  )

  if (user.status === 'BLOCKED') {
    await supabase.auth.signOut()
    redirect(BLOCKED_PATH)
  }

  redirect(AFTER_SIGN_IN)
}

/** One tap into a demo. The sign-in page only offers it where GUEST_DEMO is on. */
export async function signInAsGuestAction(): Promise<AuthFormState> {
  if (!isGuestDemo()) return { error: 'There is no demo here.' }

  try {
    await deleteExpiredGuests()
    const guest = await createGuest()
    const supabase = await createSupabaseWriterClient()
    const { error } = await supabase.auth.signInWithPassword(guest)
    if (error) throw error
  } catch (error) {
    console.error('Could not set up a guest', error)
    return { error: 'The demo did not open. Try again in a moment.' }
  }

  redirect(AFTER_SIGN_IN)
}

export async function signUpAction(
  _previous: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const parsed = signUpSchema.safeParse({
    email: formData.get('email'),
    password: formData.get('password'),
    displayName: formData.get('displayName'),
  })
  if (!parsed.success) return { error: firstIssue(parsed.error) }

  const supabase = await createSupabaseWriterClient()
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: { data: { full_name: parsed.data.displayName } },
  })

  if (error) {
    return { error: error.message }
  }

  // Email confirmation is on: there is no session yet, so there is nothing to provision.
  if (!data.session || !data.user?.email) {
    return { error: 'Check your email to confirm the address, then sign in.' }
  }

  await provisionUser(
    { id: data.user.id, email: data.user.email, displayName: parsed.data.displayName },
    serverEnv().SUPER_ADMIN_EMAIL,
  )

  redirect(AFTER_SIGN_IN)
}

export async function signInWithGoogleAction(): Promise<AuthFormState> {
  const supabase = await createSupabaseWriterClient()
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: `${clientEnv().NEXT_PUBLIC_SITE_URL}/callback` },
  })

  if (error || !data.url) {
    return { error: 'Google sign-in is unavailable right now.' }
  }

  redirect(data.url)
}

export type PasswordChangeState = AuthFormState & { changed: boolean }

/**
 * Asks for the current password, because a phone left unlocked on a bench is signed in too.
 *
 * Every other device is signed out: someone changing it may be doing so because another person
 * knows the old one.
 */
export async function changePasswordAction(
  _previous: PasswordChangeState,
  formData: FormData,
): Promise<PasswordChangeState> {
  const user = await requireUser()
  const parsed = passwordChangeSchema.safeParse({
    current: formData.get('current'),
    next: formData.get('next'),
  })
  if (!parsed.success) return { error: firstIssue(parsed.error), changed: false }
  const { current, next } = parsed.data

  const supabase = await createSupabaseWriterClient()
  const check = await supabase.auth.signInWithPassword({ email: user.email, password: current })
  if (check.error) {
    const wrong = check.error.code === 'invalid_credentials'
    return {
      error: wrong ? 'That is not your current password.' : 'That did not work. Try again shortly.',
      changed: false,
    }
  }

  const { error } = await supabase.auth.updateUser({ password: next })
  if (error) {
    const same = error.code === 'same_password'
    return { error: same ? 'That is the password you have now.' : error.message, changed: false }
  }

  await supabase.auth.signOut({ scope: 'others' })
  return { error: null, changed: true }
}

export async function signOutAction(): Promise<void> {
  const supabase = await createSupabaseWriterClient()
  await supabase.auth.signOut()
  redirect('/sign-in')
}
