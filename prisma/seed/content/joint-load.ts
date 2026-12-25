import type { JointLoads } from '@/lib/validation/domain'

/**
 * How much each main lift asks of each joint: 1 little, 2 moderate, 3 a lot.
 *
 * Coaching judgement, not measurement. Published work compares a few of these lifts and never
 * all of them, so the scores only claim an order within one movement: that a leg press asks
 * less of the knee than a back squat, not by how much, and not that it is safe for a sore one.
 *
 * Three habits keep the order honest:
 * - Every loaded barbell squat scores 3 for the knee, a box squat included. How far a box
 *   spares the knee depends on how it is done, which the app cannot see.
 * - Flyes score no lower for the elbow than presses, so an elbow never turns a press into a
 *   flye loaded for five reps.
 * - A bodyweight lift scores no lower than the loadable one that should be preferred to it.
 *
 * Only movements that can hold an ANCHOR slot are here, because only anchors are swapped for
 * joint pain. Anything absent is unscored, which is not the same as gentle.
 *
 * Order: knee, hip, lower back, shoulder, elbow, wrist.
 */
type Score = 1 | 2 | 3
type Row = readonly [
  knee: Score,
  hip: Score,
  lowerBack: Score,
  shoulder: Score,
  elbow: Score,
  wrist: Score,
]

const SCORES: Readonly<Record<string, Row>> = {
  // SQUAT
  'barbell-back-squat': [3, 3, 3, 2, 1, 2],
  'goblet-squat': [3, 2, 2, 1, 1, 2],
  'hack-squat': [3, 2, 1, 1, 1, 1],
  'leg-press': [2, 2, 1, 1, 1, 1],
  'barbell-full-squat': [3, 3, 3, 2, 1, 2],
  'barbell-hack-squat': [3, 3, 2, 2, 1, 2],
  'barbell-squat': [3, 3, 3, 2, 1, 2],
  'barbell-squat-to-a-bench': [3, 3, 3, 2, 1, 2],
  'box-squat': [3, 3, 3, 2, 1, 2],
  'front-barbell-squat': [3, 3, 2, 2, 1, 3],
  'front-barbell-squat-to-a-bench': [3, 3, 2, 2, 1, 3],
  'kneeling-squat': [3, 3, 3, 2, 1, 2],
  'narrow-stance-squats': [3, 3, 3, 2, 1, 2],
  'one-leg-barbell-squat': [3, 3, 2, 2, 1, 2],
  'speed-box-squat': [3, 3, 3, 2, 1, 2],
  'speed-squats': [3, 3, 3, 2, 1, 2],
  'squat-with-plate-movers': [3, 3, 3, 2, 1, 2],
  'wide-stance-barbell-squat': [3, 3, 3, 2, 1, 2],
  'bodyweight-squat': [2, 2, 1, 1, 1, 1],
  'chair-squat': [3, 2, 2, 2, 1, 2],
  'dumbbell-squat': [3, 2, 2, 1, 1, 1],
  'dumbbell-squat-to-a-bench': [3, 2, 2, 1, 1, 1],
  'lying-machine-squat': [3, 2, 1, 1, 1, 1],
  'narrow-stance-hack-squats': [3, 2, 1, 1, 1, 1],
  'narrow-stance-leg-press': [3, 2, 1, 1, 1, 1],
  'plie-dumbbell-squat': [3, 3, 2, 1, 1, 1],

  // HINGE
  'conventional-deadlift': [2, 3, 3, 1, 1, 1],
  'romanian-deadlift': [1, 3, 3, 1, 1, 1],
  'barbell-hip-thrust': [1, 2, 1, 1, 1, 1],
  'dumbbell-romanian-deadlift': [1, 2, 2, 1, 1, 1],
  'back-extension': [1, 2, 2, 1, 1, 1],
  'barbell-glute-bridge': [1, 2, 1, 1, 1, 1],
  'good-morning': [1, 3, 3, 2, 1, 2],
  'good-morning-off-pins': [1, 3, 3, 2, 1, 2],
  'hanging-bar-good-morning': [1, 3, 3, 2, 1, 2],
  'one-arm-side-deadlift': [2, 3, 3, 1, 1, 1],
  'stiff-legged-barbell-deadlift': [1, 3, 3, 1, 1, 1],
  'sumo-deadlift': [2, 3, 3, 1, 1, 1],
  'cable-deadlifts': [2, 2, 2, 1, 1, 1],
  'leverage-deadlift': [2, 2, 2, 1, 1, 1],
  'pull-through': [1, 2, 2, 1, 1, 1],
  'reverse-hyperextension': [1, 2, 2, 1, 1, 1],
  'stiff-legged-dumbbell-deadlift': [1, 2, 2, 1, 1, 1],
  'single-leg-glute-bridge': [1, 2, 1, 1, 1, 1],

  // HORIZONTAL_PRESS
  'barbell-bench-press': [1, 1, 1, 3, 2, 2],
  'dumbbell-bench-press': [1, 1, 1, 2, 2, 1],
  'weighted-dip': [1, 1, 1, 3, 3, 2],
  'machine-chest-press': [1, 1, 1, 2, 2, 1],
  'barbell-bench-press-medium-grip': [1, 1, 1, 3, 2, 2],
  'barbell-guillotine-bench-press': [1, 1, 1, 3, 2, 2],
  'decline-barbell-bench-press': [1, 1, 1, 3, 2, 2],
  'neck-press': [1, 1, 1, 3, 2, 2],
  'wide-grip-barbell-bench-press': [1, 1, 1, 3, 2, 2],
  'wide-grip-decline-barbell-bench-press': [1, 1, 1, 3, 2, 2],
  'cable-chest-press': [1, 1, 1, 2, 2, 1],
  'decline-dumbbell-bench-press': [1, 1, 1, 2, 2, 1],
  'decline-dumbbell-flyes': [1, 1, 1, 3, 2, 1],
  'dumbbell-bench-press-with-neutral-grip': [1, 1, 1, 2, 2, 1],
  'leverage-chest-press': [1, 1, 1, 2, 2, 1],
  'leverage-decline-chest-press': [1, 1, 1, 2, 2, 1],
  'machine-bench-press': [1, 1, 1, 2, 2, 1],
  'one-arm-dumbbell-bench-press': [1, 1, 1, 2, 2, 1],
  pushups: [1, 1, 1, 2, 2, 3],
  'pushups-close-and-wide-hand-positions': [1, 1, 1, 3, 2, 3],
  'standing-cable-chest-press': [1, 1, 2, 2, 2, 1],
  'bodyweight-flyes': [1, 1, 2, 3, 2, 3],
  butterfly: [1, 1, 1, 2, 2, 1],
  'cable-crossover': [1, 1, 1, 2, 2, 1],
  'dumbbell-flyes': [1, 1, 1, 3, 2, 1],
  'flat-bench-cable-flyes': [1, 1, 1, 2, 2, 1],
  'low-cable-crossover': [1, 1, 1, 2, 2, 1],
  'one-arm-flat-bench-dumbbell-flye': [1, 1, 1, 3, 2, 1],
  'single-arm-cable-crossover': [1, 1, 1, 2, 2, 1],

  // INCLINE_PRESS
  'incline-barbell-press': [1, 1, 1, 3, 2, 2],
  'incline-dumbbell-press': [1, 1, 1, 2, 2, 1],
  'low-to-high-cable-fly': [1, 1, 1, 2, 2, 1],
  'barbell-incline-bench-press-medium-grip': [1, 1, 1, 3, 2, 2],
  'hammer-grip-incline-db-bench-press': [1, 1, 1, 2, 2, 1],
  'incline-cable-chest-press': [1, 1, 1, 2, 2, 1],
  'incline-dumbbell-bench-with-palms-facing-in': [1, 1, 1, 2, 2, 1],
  'incline-dumbbell-flyes': [1, 1, 1, 3, 2, 1],
  'incline-push-up': [1, 1, 1, 2, 2, 2],
  'incline-push-up-medium': [1, 1, 1, 2, 2, 2],
  'incline-push-up-reverse-grip': [1, 1, 1, 2, 2, 3],
  'incline-push-up-wide': [1, 1, 1, 3, 2, 2],
  'leverage-incline-chest-press': [1, 1, 1, 2, 2, 1],
  'incline-cable-flye': [1, 1, 1, 2, 2, 1],

  // VERTICAL_PRESS
  'barbell-overhead-press': [1, 1, 2, 3, 2, 2],
  'seated-dumbbell-shoulder-press': [1, 1, 1, 2, 2, 1],
  'machine-shoulder-press': [1, 1, 1, 2, 2, 1],
  'anti-gravity-press': [1, 1, 2, 3, 2, 2],
  'barbell-shoulder-press': [1, 1, 2, 3, 2, 2],
  'bradford-rocky-presses': [1, 1, 2, 3, 2, 2],
  'seated-barbell-military-press': [1, 1, 2, 3, 2, 2],
  'standing-barbell-press-behind-neck': [1, 1, 2, 3, 2, 2],
  'standing-bradford-press': [1, 1, 2, 3, 2, 2],
  'standing-military-press': [1, 1, 2, 3, 2, 2],
  'alternating-cable-shoulder-press': [1, 1, 2, 2, 2, 1],
  'arnold-dumbbell-press': [1, 1, 1, 3, 2, 1],
  'cable-shoulder-press': [1, 1, 2, 2, 2, 1],
  'cuban-press': [1, 1, 2, 3, 2, 1],
  'dumbbell-one-arm-shoulder-press': [1, 1, 2, 2, 2, 1],
  'dumbbell-shoulder-press': [1, 1, 1, 2, 2, 1],
  'leverage-shoulder-press': [1, 1, 1, 2, 2, 1],
  'machine-shoulder-military-press': [1, 1, 1, 2, 2, 1],
  'seated-cable-shoulder-press': [1, 1, 1, 2, 2, 1],
  'seated-dumbbell-press': [1, 1, 1, 2, 2, 1],
  'see-saw-press-alternating-side-press': [1, 1, 2, 2, 2, 1],
  'standing-alternating-dumbbell-press': [1, 1, 2, 2, 2, 1],
  'standing-dumbbell-press': [1, 1, 2, 2, 2, 1],
  'standing-palm-in-one-arm-dumbbell-press': [1, 1, 2, 2, 2, 1],
  'standing-palms-in-dumbbell-press': [1, 1, 2, 2, 2, 1],

  // HORIZONTAL_PULL
  'barbell-row': [1, 2, 3, 1, 2, 1],
  'single-arm-dumbbell-row': [1, 1, 1, 1, 2, 1],
  'chest-supported-row': [1, 1, 1, 1, 2, 1],
  'seated-cable-row': [1, 1, 2, 1, 2, 1],
  'bent-over-barbell-row': [1, 2, 3, 1, 2, 1],
  'bent-over-one-arm-long-bar-row': [1, 2, 3, 1, 2, 1],
  'bent-over-two-arm-long-bar-row': [1, 2, 3, 1, 2, 1],
  'one-arm-long-bar-row': [1, 2, 3, 1, 2, 1],
  'reverse-grip-bent-over-rows': [1, 2, 3, 1, 2, 2],
  'straight-bar-bench-mid-rows': [1, 2, 3, 1, 2, 1],
  't-bar-row-with-handle': [1, 2, 3, 1, 2, 1],
  'bent-over-two-dumbbell-row': [1, 2, 2, 1, 2, 1],
  'bent-over-two-dumbbell-row-with-palms-in': [1, 2, 2, 1, 2, 1],
  'dumbbell-incline-row': [1, 1, 1, 1, 2, 1],
  'elevated-cable-rows': [1, 1, 2, 1, 2, 1],
  'kneeling-high-pulley-row': [2, 1, 1, 2, 2, 1],
  'kneeling-single-arm-high-pulley-row': [2, 1, 1, 2, 2, 1],
  'leverage-high-row': [1, 1, 1, 2, 2, 1],
  'leverage-iso-row': [1, 1, 1, 1, 2, 1],
  'lying-t-bar-row': [1, 1, 1, 1, 2, 1],
  'one-arm-dumbbell-row': [1, 1, 1, 1, 2, 1],
  'seated-cable-rows': [1, 1, 2, 1, 2, 1],
  'seated-one-arm-cable-pulley-rows': [1, 1, 2, 1, 2, 1],
  'shotgun-row': [1, 1, 2, 1, 2, 1],
  'lying-cambered-barbell-row': [1, 1, 1, 1, 2, 1],

  // VERTICAL_PULL
  'weighted-pull-up': [1, 1, 1, 3, 3, 1],
  'lat-pulldown': [1, 1, 1, 2, 2, 1],
  'close-grip-front-lat-pulldown': [1, 1, 1, 2, 2, 1],
  'full-range-of-motion-lat-pulldown': [1, 1, 1, 3, 2, 1],
  'one-arm-lat-pulldown': [1, 1, 1, 2, 2, 1],
  pullups: [1, 1, 1, 3, 3, 1],
  'underhand-cable-pulldowns': [1, 1, 1, 2, 3, 2],
  'v-bar-pulldown': [1, 1, 1, 2, 2, 1],
  'v-bar-pullup': [1, 1, 1, 3, 3, 1],
  'wide-grip-lat-pulldown': [1, 1, 1, 3, 2, 1],
}

export const SCORED_SLUGS: readonly string[] = Object.keys(SCORES)

/** Null for every joint when the lift has not been scored. */
export function jointLoadsFor(slug: string): JointLoads {
  const row = SCORES[slug]
  return {
    kneeLoad: row?.[0] ?? null,
    hipLoad: row?.[1] ?? null,
    lowerBackLoad: row?.[2] ?? null,
    shoulderLoad: row?.[3] ?? null,
    elbowLoad: row?.[4] ?? null,
    wristLoad: row?.[5] ?? null,
  }
}
