import 'server-only'
import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '@/generated/prisma/client'
import { serverEnv } from '@/lib/env/server'

const globalForPrisma = globalThis as unknown as { ledgerPrisma?: PrismaClient }

/**
 * The one way server code reaches the database.
 *
 * A function rather than an exported instance so the connection string is read on first
 * query instead of at import. Constructing at import means `next build` needs a live
 * DATABASE_URL to collect page data, which would take CI and a fresh clone down for no
 * benefit.
 *
 * Held on globalThis in development because hot reload re-evaluates modules and would
 * otherwise open a new pool on every save until Postgres refuses connections.
 *
 * Note that this connection bypasses RLS: it is the database owner. Every query in
 * lib/db must therefore scope by the authenticated user id itself. The policies in the
 * RLS migration guard the Supabase client, not this one.
 */
export function db(): PrismaClient {
  if (globalForPrisma.ledgerPrisma) return globalForPrisma.ledgerPrisma

  const client = new PrismaClient({
    adapter: new PrismaPg({ connectionString: serverEnv().DATABASE_URL }),
  })

  globalForPrisma.ledgerPrisma = client
  return client
}
