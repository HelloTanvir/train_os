import type { Equipment, MovementPattern, Muscle } from '@/lib/validation/domain'
import { BUDGETED_MUSCLES, PROGRAMMABLE_EQUIPMENT } from '@/lib/validation/domain'

interface ClassifierInput {
  name: string
  category: string
  mechanic: 'isolation' | 'compound' | null
  equipment: Equipment
  primaryMuscles: readonly Muscle[]
}

const has = (name: string, pattern: RegExp) => pattern.test(name)

/**
 * Works out which movement pattern an imported exercise belongs to, from its name, its
 * mechanic and the muscle it trains.
 *
 * Order is the whole design. The specific names come first — a face pull is rear delt work
 * and not a row, a skullcrusher is a stretch-biased triceps movement and not a press —
 * because the general rules below would otherwise swallow them. Anything that reaches the
 * end unmatched returns null, which makes it browsable and permanently unprogrammable, and
 * that is the right answer: the engine composes sessions out of patterns, so an exercise
 * with no pattern has nothing that could ever select it.
 */
export function classifyMovementPattern(input: ClassifierInput): MovementPattern | null {
  const name = input.name.toLowerCase()
  const primary = new Set(input.primaryMuscles)

  // Named movements that the general rules would misfile.
  if (has(name, /face pull|rear delt|rear lateral|reverse (pec|fly|flye)|bent[- ]?over lateral/)) {
    return 'REAR_DELT'
  }
  if (has(name, /lateral raise|side raise|side lateral|lateral machine/)) return 'LATERAL_RAISE'
  if (has(name, /shrug|upright row/)) return null

  // Arms, split by whether the elbow is loaded overhead or at the side.
  if (primary.has('TRICEPS')) {
    // A push-up is a push-up whatever the bench is doing, so it is checked before the
    // lying/decline rule below would claim it.
    if (has(name, /push ?up/)) return 'TRICEPS_PRESS'
    if (has(name, /overhead|skull ?crusher|french press|nose breaker|lying|decline/)) {
      return 'TRICEPS_STRETCH'
    }
    if (has(name, /push ?down|press ?down|kickback|extension|close[- ]?grip|dip|triceps press/)) {
      return 'TRICEPS_PRESS'
    }
    return null
  }
  if (primary.has('BICEPS')) {
    if (has(name, /wrist|reverse curl|hammer/)) return null
    if (has(name, /incline|preacher|spider|drag|concentration/)) return 'CURL_STRETCH'
    if (has(name, /curl/)) return 'CURL'
    return null
  }

  // Pulling.
  if (has(name, /pull ?up|chin ?up|pull ?down|lat pull/)) return 'VERTICAL_PULL'
  if (primary.has('BACK') && has(name, /row|pull ?in|pullover/)) return 'HORIZONTAL_PULL'

  // Pressing.
  if (primary.has('CHEST')) {
    if (has(name, /incline|low.*to.*high/)) return 'INCLINE_PRESS'
    if (has(name, /press|dip|push ?up|fly|flye|crossover|pec deck/)) return 'HORIZONTAL_PRESS'
    return null
  }
  if (primary.has('FRONT_DELT') && has(name, /press|push press/)) return 'VERTICAL_PRESS'

  // Lower body. Lunges are checked before squats because a split squat is a lunge.
  if (has(name, /lunge|split squat|step ?up/)) return 'LUNGE'
  if (has(name, /leg extension|sissy squat|reverse nordic/)) return 'KNEE_EXTENSION'
  if (has(name, /leg curl|nordic|glute ?ham/)) return 'KNEE_FLEXION'
  if (has(name, /calf|heel raise/)) return 'CALF'
  if (
    has(
      name,
      /deadlift|romanian|good ?morning|hip thrust|glute bridge|hyperextension|back extension|pull ?through|swing/,
    )
  ) {
    return 'HINGE'
  }
  if (has(name, /squat|leg press|hack/)) return 'SQUAT'

  if (primary.has('ABS')) {
    // The ABS slot is loaded spinal flexion at twelve to twenty reps. Anti-rotation holds,
    // side bends and rotational work are all worth doing and none of them is that, so they
    // stay in the library with no pattern rather than being prescribed three sets of
    // fifteen planks.
    if (
      has(
        name,
        /plank|bridge|pallof|dead ?bug|side bend|twist|wood ?chop|rotation|judo|180|hold|isometric|crawl|circle|bicycle|air bike|windshield/,
      )
    ) {
      return null
    }
    if (
      has(
        name,
        /crunch|sit ?up|leg raise|leg pull|knee raise|roll ?out|hip raise|pike|jackknife|v ?up|leg tuck|toes to bar|hanging|leg lift/,
      )
    ) {
      return 'ABS'
    }
    return null
  }

  return null
}

/** Categories that are not resistance training and never belong in a generated block. */
const NON_TRAINING_CATEGORIES = new Set(['stretching', 'cardio'])

/**
 * Categories that are resistance training but not what a general hypertrophy block should
 * reach for unprompted: technical lifts that need coaching, and explosive work whose point
 * is not muscle growth.
 */
const SPECIALIST_CATEGORIES = new Set(['olympic weightlifting', 'plyometrics', 'strongman'])

/**
 * Movements too unstable, too technical or too niche for a program to select on its own.
 * Every one of these is still in the library and can be added to a session by hand.
 */
const NICHE = new RegExp(
  [
    'balance',
    'bosu',
    'stability ball',
    'exercise ball',
    '\\bball\\b',
    // 'Smith' alone: two of the dataset's Smith lifts omit the word 'machine'.
    '\\bsmith\\b',
    'behind the neck',
    'jefferson',
    'zercher',
    'sots',
    '\\bclean\\b',
    'snatch',
    '\\bjerk\\b',
    'muscle ?up',
    'handstand',
    'pistol',
    'kipping',
    'burpee',
    '\\bjump',
    '\\bhop\\b',
    'plyo',
    'sprint',
    // Anywhere in the name, not only the '- With Bands' suffix: 'Reverse Band Bench Press'
    // and its siblings are labelled BARBELL, so the bands and rack pins they need are
    // invisible to the engine's equipment filter and it would happily prescribe them to
    // someone who owns neither.
    '\\bbands?\\b',
    '\\bchains?\\b',
    'partner',
    'isometric',
    'stretch',
    'mobility',
    'foam roll',
    'warm ?up',
    'rehab',
    // Isometric and rotational drills that classify cleanly on their primary muscle but are
    // not the movement the slot is asking for — a push-up that ends in a side plank is not
    // three sets of chest work with two minutes' rest.
    '\\bplank\\b',
    'side bend',
    'wood ?chop',
    '\\btwist\\b',
    'pallof',
    // A straight-arm pulldown or a pullover is lat isolation, not a vertical or horizontal
    // pull, and it should never be selected as a four-set anchor at 180 seconds' rest.
    'straight[- ]?arm',
    'pullover',
    // Named movements that classify cleanly and would still be a strange thing for a
    // program to prescribe unprompted.
    'towel',
    'cocoon',
    'bottoms up',
    'butt ?up',
    'spell caster',
    'gorilla',
    'frog ',
    'janda',
    'atlas',
    'landmine 180',
  ].join('|'),
  'i',
)

/**
 * §8.2. Everything is imported and browsable; only this subset is a candidate for automatic
 * generation.
 *
 * This is the mechanism that makes seeding the whole dataset safe. Without it, a program
 * could open with a Bosu-ball single-leg something because the strings happened to classify
 * cleanly. Users never see the flag — it is an engine-selection concern, not a judgement on
 * the exercise.
 */
export function isProgrammable(input: ClassifierInput, pattern: MovementPattern | null): boolean {
  if (pattern === null) return false
  if (!PROGRAMMABLE_EQUIPMENT.includes(input.equipment as never)) return false
  if (NON_TRAINING_CATEGORIES.has(input.category)) return false
  if (SPECIALIST_CATEGORIES.has(input.category)) return false
  if (NICHE.test(input.name)) return false

  // The volume ledger only counts the twelve budgeted muscles, so an exercise targeting
  // anything else contributes nothing the engine can see. A conventional deadlift labelled
  // BACK filled a hinge anchor for four sets and left hamstrings reading as short — the
  // ledger was right, the selection was wrong.
  const primary = input.primaryMuscles[0]
  if (!primary || !BUDGETED_MUSCLES.includes(primary as never)) return false

  return true
}

/** How much of the day's recovery this costs, inferred from what it is and what loads it. */
export function inferFatigueCost(input: ClassifierInput): 1 | 2 | 3 {
  if (input.mechanic === 'isolation') return 1
  if (input.equipment === 'BARBELL') return 3
  if (input.mechanic === null) return 2
  return 2
}

const UNILATERAL =
  /one[- ]?arm|single[- ]?arm|one[- ]?leg|single[- ]?leg|alternat|split squat|lunge|step ?up|unilateral|one arm/i

export function inferUnilateral(name: string): boolean {
  return UNILATERAL.test(name)
}

export function inferRepRange(mechanic: 'isolation' | 'compound' | null): {
  low: number
  high: number
} {
  return mechanic === 'isolation' ? { low: 10, high: 15 } : { low: 6, high: 10 }
}

/**
 * Refines the primary muscle once the pattern is known.
 *
 * The dataset has one "shoulders" muscle where we have three delt heads, so an imported
 * lateral raise arrives labelled front delt. Where the pattern says otherwise, the pattern
 * wins — it is the more specific information.
 *
 * Only where the source had nothing more specific to say, though. A 'Dumbbell Lying Rear
 * Lateral Raise' matches the lateral-raise name rule and used to have its rear delts
 * overwritten with side delts, so the ledger credited three sets to a muscle the movement
 * barely trains while the one it does train went uncounted.
 *
 * The machine and cable deadlifts arrive labelled quads, so they could not fill a hinge slot
 * for the hamstrings it is there for. Only those two are corrected, not every quad-labelled
 * hinge: how much a trap-bar deadlift favours the quads depends on how it is done.
 */
export function refinePrimaryMuscle(
  primary: Muscle | undefined,
  pattern: MovementPattern | null,
  name = '',
): Muscle | null {
  if (pattern === 'REAR_DELT') return 'REAR_DELT'

  if (pattern === 'LATERAL_RAISE') {
    return /rear|bent[- ]?over|reverse|lying/i.test(name) ? 'REAR_DELT' : 'SIDE_DELT'
  }

  if (pattern === 'HINGE' && primary === 'QUADS' && /^(cable|leverage) deadlift/i.test(name)) {
    return 'HAMSTRINGS'
  }

  return primary ?? null
}
