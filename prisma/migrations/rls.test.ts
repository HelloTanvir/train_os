import { describe, expect, it } from 'vitest'
import { scriptDb } from '../../scripts/db'

const hasDatabase = Boolean(process.env.DATABASE_URL)

/**
 * RLS is defence in depth, and defence in depth only counts if it is checked.
 *
 * Prisma bypasses these policies entirely, so nothing else in the test suite would notice
 * them being wrong — and being wrong here means anything reaching Postgres through the
 * Supabase client, Realtime included, is exposed.
 */
describe.skipIf(!hasDatabase)('row level security', () => {
  it('never lets a signed-in client write to User', async () => {
    const grants = await scriptDb.$queryRaw<{ privilege_type: string; column_name: string }[]>`
      SELECT privilege_type, column_name
      FROM information_schema.column_privileges
      WHERE table_name = 'User'
        AND grantee = 'authenticated'
        AND privilege_type IN ('UPDATE', 'INSERT', 'DELETE')
    `
    // A table-level UPDATE grant covers role and status, and the row policy constrains which
    // row may be written rather than which columns — so a member could promote themselves or
    // lift their own block through PostgREST.
    expect(grants).toEqual([])
  })

  it('lets a signed-in client read only its own row', async () => {
    const policies = await scriptDb.$queryRaw<{ policyname: string; cmd: string }[]>`
      SELECT policyname, cmd FROM pg_policies WHERE tablename = 'User'
    `
    expect(policies).toEqual([{ policyname: 'user_reads_own_row', cmd: 'SELECT' }])
  })

  it('gives a signed-in client no way into the audit log at all', async () => {
    const grants = await scriptDb.$queryRaw<{ privilege_type: string }[]>`
      SELECT DISTINCT privilege_type
      FROM information_schema.table_privileges
      WHERE table_name = 'AdminAction' AND grantee = 'authenticated'
    `
    const policies = await scriptDb.$queryRaw<{ policyname: string }[]>`
      SELECT policyname FROM pg_policies WHERE tablename = 'AdminAction'
    `
    expect(grants).toEqual([])
    expect(policies).toEqual([])
  })

  it('has row level security on every table', async () => {
    const unprotected = await scriptDb.$queryRaw<{ relname: string }[]>`
      SELECT c.relname
      FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public'
        AND c.relkind = 'r'
        AND c.relname NOT LIKE '\\_%'
        AND NOT c.relrowsecurity
    `
    expect(unprotected).toEqual([])
  })

  it('never grants a client write access to anything but its own body metrics', async () => {
    const writable = await scriptDb.$queryRaw<{ table_name: string; privilege_type: string }[]>`
      SELECT table_name, privilege_type
      FROM information_schema.table_privileges
      WHERE table_schema = 'public'
        AND grantee = 'authenticated'
        AND privilege_type IN ('INSERT', 'UPDATE', 'DELETE')
      ORDER BY table_name, privilege_type
    `
    expect(writable.map((row) => row.table_name)).toEqual([
      'BodyMetric',
      'BodyMetric',
      'BodyMetric',
    ])
  })

  /**
   * Supabase grants its client roles everything on every new table. A plain Postgres does not,
   * so this only bites when the suite runs against a real project.
   */
  it('gives a signed-out client nothing, and no client the migration history', async () => {
    const grants = await scriptDb.$queryRaw<{ grantee: string; table_name: string }[]>`
      SELECT DISTINCT grantee, table_name
      FROM information_schema.table_privileges
      WHERE table_schema = 'public'
        AND (
          grantee = 'anon'
          OR (grantee = 'authenticated' AND table_name = '_prisma_migrations')
        )
    `
    expect(grants).toEqual([])
  })

  /**
   * Only meaningful against Supabase: a plain Postgres has no `supabase_realtime`
   * publication, and the migrations deliberately skip publishing rather than inventing one.
   * Asserted anyway so that running the suite against a real project catches an over-publish.
   */
  it('publishes only the tables that need to reach a second device', async () => {
    const [publication] = await scriptDb.$queryRaw<{ exists: boolean }[]>`
      SELECT EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') AS "exists"
    `
    if (!publication?.exists) return

    const published = await scriptDb.$queryRaw<{ tablename: string }[]>`
      SELECT tablename FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' ORDER BY tablename
    `
    // Every row on the wire is a row RLS has to be evaluated against.
    expect(published.map((row) => row.tablename)).toEqual(['Program', 'Session', 'SetLog'])
  })
})
