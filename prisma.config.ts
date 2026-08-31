import 'dotenv/config'
import { defineConfig, env } from 'prisma/config'

/**
 * Prisma 7 no longer reads configuration from package.json, no longer loads .env itself,
 * and no longer accepts connection URLs in the schema.
 *
 * The URL here is the *direct* one, because everything this file configures is a migration
 * or introspection command and DDL does not survive a transaction pooler. The application's
 * client goes through the pooled URL instead, via the pg driver adapter in src/lib/db.
 */
export default defineConfig({
  schema: 'prisma/schema',
  datasource: {
    url: env('DIRECT_URL'),
  },
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx prisma/seed/index.ts',
  },
})
