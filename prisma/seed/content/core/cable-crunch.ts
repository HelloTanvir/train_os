import type { CoreExercise } from '../types'

const exercise: CoreExercise = {
  slug: 'cable-crunch',
  name: 'Cable crunch',
  movementPattern: 'ABS',
  primaryMuscle: 'ABS',
  secondaryMuscles: [],
  equipment: 'CABLE',
  fatigueCost: 1,
  isUnilateral: false,
  defaultRepRange: { low: 10, high: 20 },
  guide: {
    depth: 'CUES_ONLY',
    cues: [
      {
        label: 'Hip position',
        text: 'Kneel with your hips stacked over your knees, thighs vertical, and keep them there. Settling back onto your heels turns every rep into a hinge and the abs stop paying for it.',
      },
      {
        label: 'Hands',
        text: 'Rope ends held at your temples, elbows folded. Your hands are hooks holding the weight in place, not levers pulling it down.',
      },
      {
        label: 'Where the movement comes from',
        text: 'Curl the ribcage toward the pelvis and round the spine one segment at a time. If your torso stays rigid and swings as a unit, you are training hip flexors with an expensive cable attached.',
      },
      {
        label: 'Range',
        text: 'The spine only flexes so far, so the rep is short and should look short. Start with the ribs open, finish with the ribcage closed down onto the hips, and let the stack pull you back open slowly.',
      },
    ],
  },
}

export default exercise
