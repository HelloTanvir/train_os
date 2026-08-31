import type { CoreExercise } from '../types'

const exercise: CoreExercise = {
  slug: 'dumbbell-romanian-deadlift',
  name: 'Dumbbell Romanian deadlift',
  movementPattern: 'HINGE',
  primaryMuscle: 'HAMSTRINGS',
  secondaryMuscles: ['GLUTES', 'LOWER_BACK'],
  equipment: 'DUMBBELL',
  fatigueCost: 2,
  isUnilateral: false,
  isStretchBiased: true,
  defaultRepRange: { low: 8, high: 12 },
  guide: {
    depth: 'CUES_ONLY',
    cues: [
      {
        label: 'Dumbbell path',
        text: 'Run the dumbbells down the front of your thighs, close enough to graze them. Held out to the sides they can travel past your knees while your hips barely move, and the rep becomes a bend rather than a hinge.',
      },
      {
        label: 'Hips back',
        text: 'Start the descent by pushing your hips back, knees soft and then held where they are. If the knees drift forward as you lower, the work moves to your quads and the hamstrings stop lengthening.',
      },
      {
        label: 'Range of motion',
        text: 'The dumbbells pass outside your shins instead of jamming into them, so you can hinge further than a bar lets you. Take that extra range only while your lower back holds its arch — hamstring tension ends the rep, not the floor.',
      },
      {
        label: 'Grip ceiling',
        text: 'Your fingers fail before your hamstrings do, and there is a heaviest pair of dumbbells in the rack. Hook your fingers deep or use straps, so the set ends when your hips are done.',
      },
    ],
  },
}

export default exercise
