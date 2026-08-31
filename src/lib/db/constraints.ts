/**
 * Names of the database constraints the application deliberately recovers from, rather
 * than treating as bugs. Each one is defined in a migration; changing a name there means
 * changing it here.
 */
export const CONSTRAINTS = {
  /** Partial unique index making a second SUPER_ADMIN impossible. */
  oneSuperAdmin: 'User_one_super_admin',
  /** Makes replaying an offline write queue idempotent. */
  setLogClientId: 'SetLog_sessionId_clientId_key',
} as const
