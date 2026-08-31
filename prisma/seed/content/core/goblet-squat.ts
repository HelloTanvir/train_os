import type { CoreExercise } from '../types'

const exercise: CoreExercise = {
  slug: 'goblet-squat',
  name: 'Goblet squat',
  movementPattern: 'SQUAT',
  primaryMuscle: 'QUADS',
  secondaryMuscles: ['GLUTES', 'ADDUCTORS'],
  equipment: 'DUMBBELL',
  fatigueCost: 2,
  isUnilateral: false,
  isStretchBiased: true,
  defaultRepRange: { low: 8, high: 15 },
  guide: {
    depth: 'CUES_ONLY',
    cues: [
      {
        label: 'Holding position',
        text: 'Hold the dumbbell vertically, both hands cupped under the top end, the bottom end resting against your sternum. Your hands and upper back give out on this lift long before your legs do, so the hold is what decides how much you can use.',
      },
      {
        label: 'Elbows in',
        text: 'Keep your elbows tucked under the weight and against your ribs. Let them flare and the dumbbell sags away from your chest, which hands the rep to your lower back.',
      },
      {
        label: 'Counterbalance',
        text: 'The load sits in front of your midline and counterweights you, so your torso can stay close to vertical instead of folding forward. Use it: sit straight down between your feet rather than pushing your hips back.',
      },
      {
        label: 'Depth',
        text: 'Go down until your elbows pass inside your thighs, heels flat, pelvis not tucking under. Most people reach parallel or below here, deeper than they manage with a load behind them, because the front weight keeps them upright.',
      },
    ],
  },
}

export default exercise
