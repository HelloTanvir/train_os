import { requireEnv, scriptDb } from './db'

/**
 * Promotes the account matching SUPER_ADMIN_EMAIL, for the case where that account already
 * exists — someone signed up before the variable was set, or the variable changed later.
 *
 * A first sign-in does not need this: provisionUser promotes automatically while the seat
 * is empty. This script is for the other order of events.
 */
async function main(): Promise<void> {
  const email = requireEnv('SUPER_ADMIN_EMAIL')

  const existingOwner = await scriptDb.user.findFirst({
    where: { role: 'SUPER_ADMIN' },
    select: { email: true },
  })

  if (existingOwner) {
    if (existingOwner.email.toLowerCase() === email.toLowerCase()) {
      console.log(`Already the owner: ${existingOwner.email}`)
      return
    }
    console.error(
      `Refusing to act. ${existingOwner.email} already holds the owner account, and there is ` +
        `exactly one. Demote them from the admin panel first, or point SUPER_ADMIN_EMAIL at them.`,
    )
    process.exitCode = 1
    return
  }

  const candidate = await scriptDb.user.findFirst({
    where: { email: { equals: email, mode: 'insensitive' } },
    select: { id: true, email: true },
  })

  if (!candidate) {
    console.log(
      `No account yet for ${email}. Sign in with it once — it will be promoted automatically.`,
    )
    return
  }

  await scriptDb.user.update({
    where: { id: candidate.id },
    data: { role: 'SUPER_ADMIN', status: 'ACTIVE' },
  })

  console.log(`Promoted ${candidate.email} to owner.`)
}

main()
  .catch((error: unknown) => {
    console.error(error)
    process.exitCode = 1
  })
  .finally(() => scriptDb.$disconnect())
