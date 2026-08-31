import type { CoreExercise } from '../types'

const exercise: CoreExercise = {
  slug: 'hanging-leg-raise',
  name: 'Hanging leg raise',
  movementPattern: 'ABS',
  primaryMuscle: 'ABS',
  secondaryMuscles: ['FOREARMS'],
  equipment: 'BODYWEIGHT',
  fatigueCost: 1,
  isUnilateral: false,
  defaultRepRange: { low: 8, high: 15 },
  guide: {
    depth: 'CUES_ONLY',
    cues: [
      {
        label: 'The hang',
        text: 'Pull your shoulder blades down away from your ears and hold them there. A dead, passive hang leaves you swinging, and you cannot move your pelvis from the end of a pendulum.',
      },
      {
        label: 'Pelvic tilt',
        text: 'Raising the legs to horizontal is hip flexor work. The abs only take over once you curl the tailbone up toward your ribs, so treat the pelvic tilt as the rep and the leg lift as the run-up.',
      },
      {
        label: 'Knees or straight legs',
        text: 'Straight legs make a longer lever and a harder rep. If you cannot tilt the pelvis with them straight, bend the knees and keep the tilt, rather than keeping the long legs and losing it.',
      },
      {
        label: 'Lowering',
        text: 'Untilt the pelvis and lower the legs deliberately. Dropping them lets the body swing forward and the next rep rides that swing instead of the abs.',
      },
    ],
  },
}

export default exercise
