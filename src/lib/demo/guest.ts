import 'server-only'
import { supabaseAdmin } from '@/lib/auth/supabase-admin'
import { db } from '@/lib/db/client'
import { provisionUser } from '@/lib/db/users'
import { serverEnv } from '@/lib/env/server'
import type { Credentials } from '@/lib/validation/auth'
import { GUEST_EMAIL_DOMAIN } from './guest-email'
import { createSampleHistory } from './sample-history'

const GUEST_LIFETIME_MS = 24 * 60 * 60 * 1000

/** Whether this installation lets anyone in as a guest. Off unless it says so. */
export function isGuestDemo(): boolean {
  return serverEnv().GUEST_DEMO === 'true'
}

/**
 * Makes an account with sample training in it, for one visitor. Each gets their own, so nobody
 * finds what the visitor before them changed.
 *
 * Supabase's anonymous sign-in would be the obvious tool, but it has no email, which every account
 * here needs, and it is refused while sign-ups are closed.
 */
export async function createGuest(): Promise<Credentials> {
  const email = `guest-${crypto.randomUUID()}${GUEST_EMAIL_DOMAIN}`
  const password = crypto.randomUUID()
  const { data, error } = await supabaseAdmin().auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  })
  if (error) throw error

  const { id } = data.user
  try {
    await provisionUser({ id, email, displayName: 'Guest' }, serverEnv().SUPER_ADMIN_EMAIL)
    await createSampleHistory(id)
  } catch (cause) {
    await deleteGuest(id)
    throw cause
  }
  return { email, password }
}

/** Runs when the next guest arrives, which spares the demo a scheduler. */
export async function deleteExpiredGuests(now: Date = new Date()): Promise<void> {
  const expired = await db().user.findMany({
    where: {
      email: { endsWith: GUEST_EMAIL_DOMAIN },
      createdAt: { lt: new Date(now.getTime() - GUEST_LIFETIME_MS) },
    },
    select: { id: true },
  })
  for (const { id } of expired) await deleteGuest(id)
}

/** The sign-in goes first: while the row is there, a failure is found and tried again. */
async function deleteGuest(id: string): Promise<void> {
  const { error } = await supabaseAdmin().auth.admin.deleteUser(id)
  if (error && error.code !== 'user_not_found') {
    console.error(`Could not delete the guest ${id}: ${error.message}`)
    return
  }
  await db().user.deleteMany({ where: { id } })
}
