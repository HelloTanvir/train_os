import type { CoreExercise } from '../types'

const exercise: CoreExercise = {
  slug: 'dumbbell-overhead-triceps-extension',
  name: 'Dumbbell overhead triceps extension',
  movementPattern: 'TRICEPS_STRETCH',
  primaryMuscle: 'TRICEPS',
  secondaryMuscles: [],
  equipment: 'DUMBBELL',
  fatigueCost: 1,
  isUnilateral: false,
  isStretchBiased: true,
  defaultRepRange: { low: 10, high: 15 },
  guide: {
    depth: 'CUES_ONLY',
    cues: [
      {
        label: 'Grip',
        text: 'Both palms flat under the top plate, thumbs wrapped around the handle. Holding the handle alone lets the dumbbell tip and the set becomes a wrist problem before it becomes a triceps one.',
      },
      {
        label: 'Upper arm angle',
        text: 'Upper arms beside your ears and near vertical for the whole set. That overhead shoulder position is the only reason to hold a dumbbell up there rather than press it.',
      },
      {
        label: 'Resistance curve',
        text: 'A dumbbell is heaviest with the elbows bent and weighs almost nothing once the arms lock out. Take your time in the bottom half and do not hunt for a squeeze at the top.',
      },
      {
        label: 'Bottom position',
        text: 'Let the dumbbell sink behind your head, well past a right angle at the elbow, until the triceps pull. Sit on an upright bench so you cannot arch the lower back to fake the range.',
      },
    ],
  },
}

export default exercise
