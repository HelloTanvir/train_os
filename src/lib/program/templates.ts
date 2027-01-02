import type { MovementPattern, SlotRole, Split } from '@/lib/validation/domain'

export interface TemplateSlot {
  pattern: MovementPattern
  role: SlotRole
}

export interface DayTemplate {
  key: string
  name: string
  slots: readonly TemplateSlot[]
}

const anchor = (pattern: MovementPattern): TemplateSlot => ({ pattern, role: 'ANCHOR' })
const secondary = (pattern: MovementPattern): TemplateSlot => ({ pattern, role: 'SECONDARY' })
const isolation = (pattern: MovementPattern): TemplateSlot => ({ pattern, role: 'ISOLATION' })

/**
 * The day templates. Every one puts its compounds first: whatever sits at the front of a
 * session accrues the most strength progress, and leading with isolation drops the load on
 * the following compound by 10-30% while buying no extra hypertrophy for the isolation.
 */
const DAY_TEMPLATES = {
  // Two days have to hold the whole week, so these are longer than an hour and the clock cuts them.
  twiceA: {
    key: 'twiceA',
    name: 'Full body A',
    slots: [
      anchor('SQUAT'),
      anchor('HORIZONTAL_PRESS'),
      secondary('HORIZONTAL_PULL'),
      secondary('KNEE_FLEXION'),
      isolation('LATERAL_RAISE'),
      isolation('CALF'),
      isolation('ABS'),
      isolation('CURL'),
      isolation('TRICEPS_STRETCH'),
      isolation('REAR_DELT'),
    ],
  },
  twiceB: {
    key: 'twiceB',
    name: 'Full body B',
    slots: [
      anchor('HINGE'),
      anchor('VERTICAL_PRESS'),
      secondary('VERTICAL_PULL'),
      secondary('INCLINE_PRESS'),
      isolation('KNEE_EXTENSION'),
      isolation('ABS'),
      isolation('LATERAL_RAISE'),
      isolation('CALF'),
      isolation('CURL_STRETCH'),
      isolation('TRICEPS_PRESS'),
    ],
  },
  fullA: {
    key: 'fullA',
    name: 'Full body A',
    slots: [
      anchor('SQUAT'),
      anchor('HORIZONTAL_PRESS'),
      secondary('HORIZONTAL_PULL'),
      isolation('KNEE_FLEXION'),
      isolation('LATERAL_RAISE'),
      isolation('ABS'),
      isolation('CALF'),
    ],
  },
  fullB: {
    key: 'fullB',
    name: 'Full body B',
    slots: [
      anchor('HINGE'),
      anchor('VERTICAL_PRESS'),
      secondary('VERTICAL_PULL'),
      isolation('KNEE_EXTENSION'),
      isolation('CALF'),
      isolation('TRICEPS_PRESS'),
      isolation('CURL'),
    ],
  },
  fullC: {
    key: 'fullC',
    name: 'Full body C',
    slots: [
      anchor('INCLINE_PRESS'),
      anchor('HORIZONTAL_PULL'),
      secondary('SQUAT'),
      isolation('LATERAL_RAISE'),
      isolation('TRICEPS_STRETCH'),
      isolation('ABS'),
      isolation('CURL_STRETCH'),
    ],
  },
  upperA: {
    key: 'upperA',
    name: 'Upper A',
    slots: [
      anchor('HORIZONTAL_PRESS'),
      anchor('HORIZONTAL_PULL'),
      secondary('VERTICAL_PRESS'),
      secondary('VERTICAL_PULL'),
      isolation('LATERAL_RAISE'),
      isolation('CURL'),
      isolation('TRICEPS_PRESS'),
    ],
  },
  upperB: {
    key: 'upperB',
    name: 'Upper B',
    slots: [
      anchor('INCLINE_PRESS'),
      anchor('VERTICAL_PULL'),
      secondary('HORIZONTAL_PRESS'),
      isolation('REAR_DELT'),
      isolation('LATERAL_RAISE'),
      isolation('TRICEPS_STRETCH'),
      isolation('CURL_STRETCH'),
    ],
  },
  lowerA: {
    key: 'lowerA',
    name: 'Lower A',
    slots: [
      anchor('SQUAT'),
      secondary('KNEE_FLEXION'),
      secondary('LUNGE'),
      isolation('KNEE_EXTENSION'),
      isolation('CALF'),
      isolation('ABS'),
      isolation('LATERAL_RAISE'),
    ],
  },
  lowerB: {
    key: 'lowerB',
    name: 'Lower B',
    slots: [
      anchor('HINGE'),
      secondary('SQUAT'),
      secondary('KNEE_FLEXION'),
      isolation('KNEE_EXTENSION'),
      isolation('CALF'),
      isolation('ABS'),
      isolation('LATERAL_RAISE'),
    ],
  },
  pushA: {
    key: 'pushA',
    name: 'Push A',
    slots: [
      anchor('HORIZONTAL_PRESS'),
      secondary('VERTICAL_PRESS'),
      secondary('INCLINE_PRESS'),
      isolation('LATERAL_RAISE'),
      isolation('TRICEPS_PRESS'),
      isolation('TRICEPS_STRETCH'),
    ],
  },
  pushB: {
    key: 'pushB',
    name: 'Push B',
    slots: [
      anchor('INCLINE_PRESS'),
      secondary('HORIZONTAL_PRESS'),
      secondary('VERTICAL_PRESS'),
      isolation('LATERAL_RAISE'),
      isolation('TRICEPS_STRETCH'),
      isolation('TRICEPS_PRESS'),
    ],
  },
  pullA: {
    key: 'pullA',
    name: 'Pull A',
    slots: [
      anchor('VERTICAL_PULL'),
      secondary('HORIZONTAL_PULL'),
      isolation('REAR_DELT'),
      isolation('CURL'),
      isolation('CURL_STRETCH'),
    ],
  },
  pullB: {
    key: 'pullB',
    name: 'Pull B',
    slots: [
      anchor('HORIZONTAL_PULL'),
      secondary('VERTICAL_PULL'),
      isolation('REAR_DELT'),
      isolation('CURL_STRETCH'),
      isolation('CURL'),
    ],
  },
  legsA: {
    key: 'legsA',
    name: 'Legs A',
    slots: [
      anchor('SQUAT'),
      secondary('KNEE_FLEXION'),
      isolation('KNEE_EXTENSION'),
      isolation('CALF'),
      isolation('ABS'),
      isolation('LATERAL_RAISE'),
    ],
  },
  legsB: {
    key: 'legsB',
    name: 'Legs B',
    slots: [
      anchor('HINGE'),
      secondary('LUNGE'),
      secondary('KNEE_FLEXION'),
      isolation('KNEE_EXTENSION'),
      isolation('CALF'),
      isolation('ABS'),
      isolation('LATERAL_RAISE'),
    ],
  },
  // Bigger arms: a curl in every workout and a triceps lift in three, on top of what pressing and
  // pulling give them. Triceps lifts in all four cost the side delts their weekly minimum.
  armsUpperA: {
    key: 'armsUpperA',
    name: 'Upper and arms A',
    slots: [
      anchor('HORIZONTAL_PRESS'),
      anchor('HORIZONTAL_PULL'),
      secondary('INCLINE_PRESS'),
      isolation('CURL'),
      isolation('TRICEPS_STRETCH'),
      isolation('LATERAL_RAISE'),
    ],
  },
  armsLowerA: {
    key: 'armsLowerA',
    name: 'Lower and arms A',
    slots: [
      anchor('SQUAT'),
      secondary('KNEE_FLEXION'),
      secondary('LUNGE'),
      isolation('CURL'),
      isolation('TRICEPS_PRESS'),
      isolation('CALF'),
      isolation('ABS'),
      isolation('LATERAL_RAISE'),
    ],
  },
  armsUpperB: {
    key: 'armsUpperB',
    name: 'Upper and arms B',
    slots: [
      anchor('VERTICAL_PRESS'),
      anchor('VERTICAL_PULL'),
      secondary('INCLINE_PRESS'),
      isolation('LATERAL_RAISE'),
      isolation('CURL_STRETCH'),
      isolation('REAR_DELT'),
    ],
  },
  armsLowerB: {
    key: 'armsLowerB',
    name: 'Lower and arms B',
    slots: [
      anchor('HINGE'),
      secondary('SQUAT'),
      isolation('TRICEPS_PRESS'),
      isolation('CURL'),
      isolation('CALF'),
      isolation('ABS'),
      isolation('LATERAL_RAISE'),
    ],
  },
  // Legs and glutes: three days with a squat or a hinge, and the upper body on two.
  glutesLowerA: {
    key: 'glutesLowerA',
    name: 'Legs and glutes A',
    slots: [
      anchor('SQUAT'),
      secondary('KNEE_FLEXION'),
      secondary('LUNGE'),
      isolation('LATERAL_RAISE'),
      isolation('CALF'),
      isolation('ABS'),
    ],
  },
  glutesUpper: {
    key: 'glutesUpper',
    name: 'Upper body',
    slots: [
      anchor('HORIZONTAL_PRESS'),
      anchor('HORIZONTAL_PULL'),
      secondary('VERTICAL_PRESS'),
      secondary('VERTICAL_PULL'),
      isolation('CURL'),
      isolation('TRICEPS_STRETCH'),
      isolation('LATERAL_RAISE'),
    ],
  },
  glutesLowerB: {
    key: 'glutesLowerB',
    name: 'Legs and glutes B',
    slots: [
      anchor('HINGE'),
      secondary('SQUAT'),
      secondary('LUNGE'),
      isolation('CALF'),
      isolation('ABS'),
      isolation('LATERAL_RAISE'),
    ],
  },
  glutesFull: {
    key: 'glutesFull',
    name: 'Full body',
    slots: [
      anchor('INCLINE_PRESS'),
      secondary('SQUAT'),
      secondary('VERTICAL_PULL'),
      secondary('HINGE'),
      isolation('REAR_DELT'),
      isolation('LATERAL_RAISE'),
    ],
  },
  // Main lift strength: one heavy lift leads each day, and its pattern comes back lighter on another.
  strengthSquat: {
    key: 'strengthSquat',
    name: 'Squat day',
    slots: [
      anchor('SQUAT'),
      secondary('HINGE'),
      secondary('KNEE_FLEXION'),
      isolation('LATERAL_RAISE'),
      isolation('CALF'),
      isolation('ABS'),
      isolation('KNEE_EXTENSION'),
    ],
  },
  strengthBench: {
    key: 'strengthBench',
    name: 'Bench day',
    slots: [
      anchor('HORIZONTAL_PRESS'),
      secondary('HORIZONTAL_PULL'),
      secondary('INCLINE_PRESS'),
      secondary('VERTICAL_PULL'),
      isolation('LATERAL_RAISE'),
      isolation('CURL'),
      isolation('TRICEPS_STRETCH'),
    ],
  },
  strengthDeadlift: {
    key: 'strengthDeadlift',
    name: 'Deadlift day',
    slots: [
      anchor('HINGE'),
      secondary('SQUAT'),
      isolation('KNEE_FLEXION'),
      isolation('KNEE_EXTENSION'),
      isolation('ABS'),
      isolation('CALF'),
      isolation('LATERAL_RAISE'),
    ],
  },
  strengthPress: {
    key: 'strengthPress',
    name: 'Overhead press day',
    slots: [
      anchor('VERTICAL_PRESS'),
      secondary('HORIZONTAL_PRESS'),
      secondary('VERTICAL_PULL'),
      isolation('REAR_DELT'),
      isolation('CURL_STRETCH'),
      isolation('TRICEPS_PRESS'),
    ],
  },
} as const satisfies Record<string, DayTemplate>

export type DayTemplateKey = keyof typeof DAY_TEMPLATES

export function dayTemplate(key: DayTemplateKey): DayTemplate {
  return DAY_TEMPLATES[key]
}

export interface SplitDefinition {
  split: Split
  name: string
  days: readonly DayTemplateKey[]
  /** Shown to the user. Says why this structure and not another, in one honest sentence. */
  rationale: string
}

export const SPLIT_BY_DAYS: Record<2 | 3 | 4 | 5 | 6, SplitDefinition> = {
  2: {
    split: 'FULL_BODY_2',
    name: 'Full body ×2',
    days: ['twiceA', 'twiceB'],
    rationale:
      'With two days, both have to train the whole body, or something would wait a week. It is enough to get stronger, but most muscles get fewer sets than a longer week gives them.',
  },
  3: {
    split: 'FULL_BODY_3',
    name: 'Full body ×3',
    days: ['fullA', 'fullB', 'fullC'],
    rationale:
      'Three days cannot be split by body part without dropping something to once a week. Full body keeps frequency where it matters.',
  },
  4: {
    split: 'UPPER_LOWER_4',
    name: 'Upper / Lower ×2',
    days: ['upperA', 'lowerA', 'upperB', 'lowerB'],
    rationale:
      'Every muscle twice a week with room for two main lifts a workout. The most reliable four-day structure there is.',
  },
  5: {
    split: 'UPPER_LOWER_PPL_5',
    name: 'Upper / Lower / Push / Pull / Legs',
    // legsB rather than legsA: legsA is squat-led like lowerA, so pairing them left the week
    // with no hip hinge at all — no deadlift, no RDL, no hip thrust — and the ledger blamed
    // the resulting hamstring and glute shortfall on the calendar.
    days: ['upperA', 'lowerA', 'pushA', 'pullA', 'legsB'],
    rationale:
      'The upper body gets a third exposure without stacking the fatigue onto one day. Legs stay at twice, one squat-led and one hinge-led.',
  },
  6: {
    split: 'PPL_6',
    name: 'Push / Pull / Legs ×2',
    days: ['pushA', 'pullA', 'legsA', 'pushB', 'pullB', 'legsB'],
    rationale:
      'Twice-weekly frequency with the volume split across two sessions — easier to recover from at the same weekly set count.',
  },
}
