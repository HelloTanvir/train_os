import { createHash } from 'node:crypto'
import { type Demonstration, draw } from './draw'
import { ARMS_AND_ABS } from './lifts/arms'
import { HINGES } from './lifts/hinges'
import { PRESSES } from './lifts/presses'
import { PULLS } from './lifts/pulls'
import { RAISES } from './lifts/raises'
import { SQUATS } from './lifts/squats'
import { LIBRARY } from './library'
import { DRAWINGS_PATH } from './path'

/** The exercises Ledger draws itself, by slug. */
export const DEMONSTRATIONS: ReadonlyMap<string, Demonstration> = new Map<string, Demonstration>(
  Object.entries({
    ...SQUATS,
    ...HINGES,
    ...PRESSES,
    ...PULLS,
    ...ARMS_AND_ABS,
    ...RAISES,
    ...LIBRARY,
  }),
)

export function drawDemonstration(slug: string): string | null {
  const demonstration = DEMONSTRATIONS.get(slug)
  return demonstration ? draw(demonstration) : null
}

/**
 * Where an exercise's drawing is served, or null when Ledger has not drawn it. A changed drawing
 * gets a new address, so a phone that keeps a copy never goes on showing the old one.
 */
export function demonstrationUrl(slug: string): string | null {
  const drawing = drawDemonstration(slug)
  if (!drawing) return null
  const version = createHash('sha256').update(drawing).digest('hex').slice(0, 8)
  return `${DRAWINGS_PATH}${slug}.svg?v=${version}`
}
