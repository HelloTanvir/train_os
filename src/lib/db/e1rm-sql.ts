import 'server-only'

/**
 * Epley over effective reps, written for Postgres, expecting the SetLog alias `l`.
 *
 * It restates `estimateOneRepMax` from lib/training, which is a duplication with a reason:
 * finding an all-time best or a per-session peak across thousands of logged sets is a job for
 * the database, and shipping every set to Node to sort them is not.
 *
 * There is exactly one copy of this string, because there used to be two — the personal-best
 * query and the trend query — and only one of them was in the parity test. Changing the
 * divisor in the tested one would have left the insights chart quietly disagreeing with every
 * other number in the app while the suite stayed green.
 */
export const E1RM_SQL = e1rmSql('l."weight"')

/** The same for a load that is more than what was typed, such as a pull-up's. */
export function e1rmSql(load: string): string {
  return `(${load}) * (1 + (l."reps" + l."rir") / 30.0)`
}
