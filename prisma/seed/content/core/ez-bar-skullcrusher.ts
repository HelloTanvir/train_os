import type { CoreExercise } from '../types'

const exercise: CoreExercise = {
  slug: 'ez-bar-skullcrusher',
  name: 'EZ-bar skullcrusher',
  movementPattern: 'TRICEPS_STRETCH',
  primaryMuscle: 'TRICEPS',
  secondaryMuscles: [],
  equipment: 'BARBELL',
  fatigueCost: 2,
  isUnilateral: false,
  isStretchBiased: true,
  defaultRepRange: { low: 8, high: 12 },
  guide: {
    depth: 'CUES_ONLY',
    cues: [
      {
        label: 'Grip',
        text: 'Hands on the inner angles of the bar, about shoulder width, wrists half turned in. That angle is the reason to pick the EZ bar over a straight one: it takes the twist out of the elbow at the bottom, where the load is highest.',
      },
      {
        label: 'Upper arm angle',
        text: 'Tilt the upper arms slightly back towards your head instead of stacking them dead vertical. Vertical arms leave the triceps holding nothing at lockout and park the weight on your elbow joints.',
      },
      {
        label: 'Bar path',
        text: 'Lower past your forehead to behind your head and let the upper arms drift back a little as it travels. Only one of the three triceps heads attaches above the shoulder joint, and that small backward drift is what lengthens it. Keep the arms dead vertical and you have cut it out of the rep.',
      },
      {
        label: 'Shoulder limit',
        text: 'The shoulders move a few degrees, not freely. Once the upper arms swing back on their own you are doing a pullover and the lats are unloading the triceps.',
      },
    ],
  },
}

export default exercise
