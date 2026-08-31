import type { CoreExercise } from '../types'

const exercise: CoreExercise = {
  slug: 'bulgarian-split-squat',
  name: 'Bulgarian split squat',
  movementPattern: 'LUNGE',
  primaryMuscle: 'QUADS',
  secondaryMuscles: ['GLUTES', 'ADDUCTORS'],
  equipment: 'DUMBBELL',
  fatigueCost: 2,
  isUnilateral: true,
  isStretchBiased: true,
  defaultRepRange: { low: 8, high: 12 },
  guide: {
    depth: 'FULL',
    steps: [
      'Pick a bench or box around knee height, roughly 40 cm. Much higher and the rear hip runs out of extension before the front leg runs out of range.',
      'Stand facing away from it and place the top of your rear foot on the bench.',
      'Step the front foot forward until the front shin finishes close to vertical at the bottom, and set the feet about a hip width apart side to side rather than in one line.',
      'Take a dumbbell in each hand, arms hanging, ribs stacked over the pelvis.',
      'Breathe in, tighten the midsection so the ribs stay down, and lower straight down until the rear knee is just off the floor and the front thigh is at or below parallel.',
      'Press the front foot into the floor and stand back up without pushing off the rear toes.',
    ],
    cues: [
      {
        label: 'Stride length',
        text: 'Judge it at the bottom of a rep, not standing up. A shorter stride keeps the front knee travelling forward and the quads doing the work; a longer one turns the rep into a hinge and hands it to the glutes and hamstrings.',
      },
      {
        label: 'Torso angle',
        text: 'Upright loads the knee and the quads. Leaning forward from the hips loads the hips and glutes. Pick one and hold it, because drifting forward as you tire quietly moves the work off the muscle you came for.',
      },
      {
        label: 'Rear foot',
        text: 'The back leg is a kickstand — force-plate work puts roughly 15% of the total through it. Laces down on the bench is kinder to the ankle; toes tucked under gives more balance but also more temptation to push with it.',
      },
      {
        label: 'Foot spacing',
        text: 'About a hip width between the feet, measured across. Set them in a single line and the limiting factor becomes your balance instead of your leg.',
      },
      {
        label: 'Front foot pressure',
        text: 'Whole foot down, pressure through the middle of the foot. A heel that lifts means you have travelled too far over the toes and the load has moved to the front of the knee.',
      },
      {
        label: 'Depth',
        text: 'Down until the rear knee brushes just above the floor. That is the longest length the front quad and adductors see in the whole rep, and it is the part people quietly cut first.',
      },
    ],
    commonMistakes: [
      {
        label: 'Feet in a single line',
        why: 'You end the set wobbling rather than out of leg, so the quad never gets near the effort that would make it grow.',
        fix: 'Step the front foot out sideways until there is about a hip width between the feet, then reset the stride length from there.',
      },
      {
        label: 'Driving off the back toes',
        why: 'Everything the rear leg pushes with comes off the front quad, and there is no way to tell how much. The same dumbbells become two different lifts on two days.',
        fix: 'Start each rep by pressing the front heel down, and keep the rear leg slack enough that you could lift it off the bench at the top.',
      },
      {
        label: 'Front knee falling inward',
        why: 'One leg in stance loads the hip abductors hard. When they fade the pelvis drops on the free side, the knee tracks inside the foot and the quad pulls at an angle it cannot use.',
        fix: 'Level the hips before the first rep and track the front knee over the second toe on the way down as well as the way up.',
      },
      {
        label: 'Standing too close to the bench',
        why: 'The front knee is forced far past the toes and the rear hip is jammed into extension, so you arch the lower back to reach depth.',
        fix: 'Step forward until the rear knee can reach the floor with the front shin close to vertical, then check it again under load.',
      },
    ],
  },
}

export default exercise
