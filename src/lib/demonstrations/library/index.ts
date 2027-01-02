import type { Demonstration } from '../draw'
import { SMITH } from './smith'
import { RESISTED } from './resisted'
import { KETTLEBELLS } from './kettlebells'
import { SHRUGS } from './shrugs'
import { WRISTS } from './forearms'
import { STRENGTH } from './strength'
import { CALISTHENICS } from './calisthenics'
import { CORE } from './core'
import { JUMPS } from './jumps'
import { MACHINES } from './machines'
import { STRETCHES } from './stretches'
import { STRONGMAN } from './strongman'
import { OLYMPIC } from './olympic'
import { MORE_SHOULDERS } from './shoulders'
import { BACKS } from './back'
import { CHESTS } from './chest'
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
  ...SMITH,
  ...RESISTED,
  ...KETTLEBELLS,
  ...SHRUGS,
  ...WRISTS,
  ...STRENGTH,
  ...CALISTHENICS,
  ...CORE,
  ...JUMPS,
  ...MACHINES,
  ...STRETCHES,
  ...STRONGMAN,
  ...OLYMPIC,
  ...MORE_SHOULDERS,
  ...BACKS,
  ...CHESTS,
}
