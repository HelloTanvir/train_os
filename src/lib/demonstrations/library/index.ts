import type { Demonstration } from '../draw'
import { ABS } from './abs'
import { CURLS } from './curls'
import { LOWER } from './legs'
import { PRESSES } from './presses'
import { PULLS } from './pulls'
import { LATERALS } from './raises'
import { TRICEPS } from './triceps'

/** The imported exercises Ledger has drawn. The rest keep their photos. */
export const LIBRARY: Record<string, Demonstration> = {
  ...CURLS,
  ...PRESSES,
  ...TRICEPS,
  ...PULLS,
  ...LATERALS,
  ...LOWER,
  ...ABS,
}
