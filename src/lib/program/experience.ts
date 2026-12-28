import type { Experience, SlotRole } from '@/lib/validation/domain'
import { ROLE_PRESCRIPTION } from './patterns'

export interface ExperienceRules {
  setsPerRole: Record<SlotRole, number>
  /** Taken off every weekly target, down to the muscle's floor. */
  targetReduction: number
  /** How far past target accessories may be taken, up to the ceiling, when there is time. */
  extraWeeklySets: number
  /** The closest to failure any week asks for. */
  minimumRir: number
}

const STANDARD: ExperienceRules = {
  setsPerRole: {
    ANCHOR: ROLE_PRESCRIPTION.ANCHOR.sets,
    SECONDARY: ROLE_PRESCRIPTION.SECONDARY.sets,
    ISOLATION: ROLE_PRESCRIPTION.ISOLATION.sets,
  },
  targetReduction: 0,
  extraWeeklySets: 0,
  minimumRir: 0,
}

/**
 * What the answer to "how long have you lifted consistently?" changes about a block.
 *
 * New lifters gain on less work, so they start with less of it and stop further from failure.
 * The direction is supported by evidence; the exact numbers are product choices.
 *
 * Experienced lifters get room for more sets rather than more sets everywhere. A fourth set on
 * every accessory costs whole lifts in a sixty-minute session, which loses more than it adds.
 */
export const EXPERIENCE_RULES: Record<Experience, ExperienceRules> = {
  BEGINNER: {
    setsPerRole: { ANCHOR: 3, SECONDARY: 3, ISOLATION: 2 },
    targetReduction: 3,
    extraWeeklySets: 0,
    minimumRir: 2,
  },
  INTERMEDIATE: STANDARD,
  ADVANCED: { ...STANDARD, extraWeeklySets: 4 },
}

export const EXPERIENCE_LABEL: Record<Experience, string> = {
  BEGINNER: 'Under 6 months',
  INTERMEDIATE: '6 months to 2 years',
  ADVANCED: 'Over 2 years',
}
