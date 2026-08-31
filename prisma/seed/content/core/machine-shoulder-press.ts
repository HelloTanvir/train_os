import type { CoreExercise } from '../types'

const exercise: CoreExercise = {
  slug: 'machine-shoulder-press',
  name: 'Machine shoulder press',
  movementPattern: 'VERTICAL_PRESS',
  primaryMuscle: 'FRONT_DELT',
  secondaryMuscles: ['TRICEPS'],
  equipment: 'MACHINE',
  fatigueCost: 1,
  isUnilateral: false,
  defaultRepRange: { low: 8, high: 12 },
  guide: {
    depth: 'CUES_ONLY',
    cues: [
      {
        label: 'Seat height',
        text: 'Set the seat so the handles start level with the middle of your shoulders. One notch too high and you begin above your head with the loaded half of the range already gone; too low and it becomes an incline press.',
      },
      {
        label: 'Back contact',
        text: 'Shoulder blades and upper back stay on the pad for every rep. The path is fixed, so the only thing left to cheat with is your torso — if your lower back peels off the pad to finish a rep, the delts have stopped being the ones pressing.',
      },
      {
        label: 'Bottom depth',
        text: 'Come down until the handles are level with your ears or a touch below. That is where the front delt is under the most load, and it is the part people quietly shorten as the set gets hard.',
      },
      {
        label: 'Top position',
        text: 'Press to straight elbows and let the shoulders ride up with the handles. The shoulder blades rotate upward on their own — do not add a deliberate shrug, and do not jam them down to stop it.',
      },
    ],
  },
}

export default exercise
