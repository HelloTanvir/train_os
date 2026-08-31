import type { CoreExercise } from '../types'

const exercise: CoreExercise = {
  slug: 'cable-biceps-curl',
  name: 'Cable curl',
  movementPattern: 'CURL',
  primaryMuscle: 'BICEPS',
  secondaryMuscles: ['FOREARMS'],
  equipment: 'CABLE',
  fatigueCost: 1,
  isUnilateral: false,
  defaultRepRange: { low: 10, high: 15 },
  guide: {
    depth: 'CUES_ONLY',
    cues: [
      {
        label: 'Stance distance',
        text: 'Pulley on the floor, then take a step or two back from it. Standing directly over the pulley makes the cable pull straight down and you have rebuilt a barbell curl.',
      },
      {
        label: 'Resistance curve',
        text: 'The angled cable still loads you with the arms straight, where a free weight gives the biceps a rest. That loaded bottom is the reason to pick this, so extend fully between reps.',
      },
      {
        label: 'Elbow position',
        text: 'Elbows pinned beside your ribs, upper arms still. If they creep forward the cable line shortens and the tension you came for disappears.',
      },
      {
        label: 'Lockout',
        text: 'The cable keeps pulling at the top too, so finish the curl rather than coasting into it. Resist the stack on the way down instead of letting it drag your arms open.',
      },
    ],
  },
}

export default exercise
