/**
 * Lifts where the whole body hangs from the hands, so body weight is most of what is lifted.
 *
 * A list and not `equipment = BODYWEIGHT`, which also holds push-ups, crunches and leg raises.
 * Those move a part of the body that nobody has weighed.
 */
const LIFTS_THE_BODY = new Set([
  'weighted-pull-up',
  'pullups',
  'v-bar-pullup',
  'chin-up',
  'weighted-dip',
  'dips-triceps-version',
])

export function liftsBodyWeight(slug: string): boolean {
  return LIFTS_THE_BODY.has(slug)
}
