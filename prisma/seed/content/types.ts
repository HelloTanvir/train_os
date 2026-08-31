import type { Equipment, MovementPattern, Muscle } from '@/lib/validation/domain'

export interface GuideCue {
  /** Two or three words naming what the cue is about: "Bar position", "Brace". */
  label: string
  text: string
}

export interface GuideMistake {
  /** The error itself, as a reader would recognise it in their own lifting. */
  label: string
  /** Why it matters. What it costs you, or what it risks. */
  why: string
  /** What to do instead. Actionable on the next set. */
  fix: string
}

/**
 * A canonical, hand-authored exercise: the lifts the engine leans on, seeded with full
 * metadata and Tier 1 coaching content rather than imported.
 *
 * These exist as their own source of truth because the engine's quality floor cannot
 * depend on how a third-party dataset happened to name and tag things. The 800+ import
 * fills in the long tail around them and dedupes against them.
 */
export interface CoreExercise {
  slug: string
  name: string
  movementPattern: MovementPattern
  primaryMuscle: Muscle
  secondaryMuscles: Muscle[]
  equipment: Equipment
  /**
   * How much of the day's recovery this lift spends. 1 is cheap (machine isolation),
   * 3 is expensive (heavy free-weight compound). Used to prefer cheaper lifts when the
   * session is short, and to find a gentler substitute when a joint hurts.
   */
  fatigueCost: 1 | 2 | 3
  isUnilateral: boolean
  /**
   * Whether this variation trains the target muscle at long length: a seated leg curl and
   * not a lying one, an overhead extension and not a pushdown, an incline curl and not a
   * preacher curl. Omitted where false, which is most of them — the flag marks the
   * variations that exist *because* of the lengthened position, not every exercise with
   * some stretch in it. Marking generously would make §7.6's coverage guarantee vacuous.
   */
  isStretchBiased?: boolean
  defaultRepRange: { low: number; high: number }
  guide: CoreGuide
}

/**
 * Depth is declared, not inferred, so an unfinished guide is a type error rather than a
 * page that quietly renders half of itself.
 *
 * FULL is the treatment §8.3 asks for on the anchors and the isolations people actually
 * do most: step-by-step, the cues that change the lift, and the mistakes worth catching.
 * CUES_ONLY is §8.3's Tier 2, for the equipment-coverage variants — a Nordic curl exists in
 * the library so a bodyweight-only user still gets knee flexion, and a handful of specific
 * cues is the honest amount to say about it. Padding it out to six steps would be the
 * generic filler §8.3 explicitly rules out.
 */
export type CoreGuide =
  | {
      depth: 'FULL'
      /** Five or six numbered steps: set up, execute, finish. */
      steps: string[]
      /** Four to six cues. */
      cues: GuideCue[]
      /** Two to four mistakes. */
      commonMistakes: GuideMistake[]
    }
  | {
      depth: 'CUES_ONLY'
      /** Two to four cues, specific to this variation. §8.3's Tier 2 depth. */
      cues: GuideCue[]
    }
