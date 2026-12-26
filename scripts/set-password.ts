import { text } from 'node:stream/consumers'
import { credentialsSchema, firstIssue } from '@/lib/validation/auth'
import { scriptDb } from './db'
import { scriptSupabase } from './supabase-admin'

/**
 * Sets an account's password, or creates the account, for an installation with sign-ups closed and
 * no mail server. The password comes in on standard input so it stays out of the process list.
 *
 * Only the sign-in is created here. The first sign-in makes the application row, and promotes
 * SUPER_ADMIN_EMAIL, as it does for every other account.
 */
async function main(): Promise<void> {
  const parsed = credentialsSchema.safeParse({
    email: process.argv[2]?.toLowerCase(),
    password: await text(process.stdin),
  })
  if (!parsed.success) throw new Error(firstIssue(parsed.error))
  const { email, password } = parsed.data

  const [existing] = await scriptDb.$queryRaw<{ id: string }[]>`
    SELECT id::text FROM auth.users WHERE email = ${email}`

  const { error } = existing
    ? await scriptSupabase.auth.admin.updateUserById(existing.id, { password })
    : await scriptSupabase.auth.admin.createUser({ email, password, email_confirm: true })
  if (error) throw error

  console.log(existing ? `Changed the password of ${email}.` : `Created ${email}.`)
}

main()
  .catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error)
    process.exitCode = 1
  })
  .finally(() => scriptDb.$disconnect())
