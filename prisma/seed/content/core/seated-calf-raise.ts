import type { CoreExercise } from '../types'

const exercise: CoreExercise = {
  slug: 'seated-calf-raise',
  name: 'Seated calf raise',
  movementPattern: 'CALF',
  primaryMuscle: 'CALVES',
  secondaryMuscles: [],
  equipment: 'MACHINE',
  fatigueCost: 1,
  isUnilateral: false,
  defaultRepRange: { low: 10, high: 20 },
  guide: {
    depth: 'CUES_ONLY',
    cues: [
      {
        label: 'Pad placement',
        text: 'Sit with the pad across the base of your quads, just above the knee, and the seat set so your knees finish around ninety degrees. Pad too far up the thigh and it slides as you press; too far down and it grinds on the kneecap.',
      },
      {
        label: 'Soleus bias',
        text: 'The bent knee slackens the gastrocnemius, so the soleus underneath takes almost the whole load. The one head-to-head trial found it no better than a straight-knee raise for soleus growth, so the real reason to pick this is that the weight rests on your thighs instead of your hands and spine.',
      },
      {
        label: 'Heel drop',
        text: 'Let the heels sink below the platform until your ankles stop you, then press until your heels are as high as they go. If the stack bottoms out or the pad digs in before your ankle runs out of range, the seat or the platform is set wrong.',
      },
      {
        label: 'No rebound',
        text: 'Come to a stop at the bottom rather than bouncing the stack back up. The Achilles will happily throw the weight up for you, and a rep the muscle never slowed down does nothing.',
      },
    ],
  },
}

export default exercise
