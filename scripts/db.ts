import 'dotenv/config'
import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '@/generated/prisma/client'

/**
 * The database client for command-line scripts — the seed and the bootstrap.
 *
 * Separate from src/lib/db/client.ts on purpose. That one is marked `server-only`, which
 * makes importing it from a Client Component a build error and importing it from a plain
 * Node process impossible. Scripts are a third context: no request, no hot reload, no
 * React. Four lines of duplication is a better trade than weakening the guard that keeps
 * Prisma out of the browser bundle.
 */
export function requireEnv(name: string): string {
  const value = process.env[name]
  if (!value) {
    throw new Error(`${name} is not set. Copy .env.example to .env and fill it in.`)
  }
  return value
}

export const scriptDb = new PrismaClient({
  adapter: new PrismaPg({ connectionString: requireEnv('DATABASE_URL') }),
})
