import type { CoreExercise } from '../types'

const exercise: CoreExercise = {
  slug: 'cable-lateral-raise',
  name: 'Cable lateral raise',
  movementPattern: 'LATERAL_RAISE',
  primaryMuscle: 'SIDE_DELT',
  secondaryMuscles: [],
  equipment: 'CABLE',
  fatigueCost: 1,
  isUnilateral: true,
  isStretchBiased: true,
  defaultRepRange: { low: 10, high: 15 },
  guide: {
    depth: 'FULL',
    steps: [
      'Set the pulley low, at hip height or below, and clip on a single handle.',
      'Stand side on with the working shoulder away from the stack and take the handle in the far hand, so the cable crosses in front of your body.',
      'Step away until the cable is roughly horizontal to your hand at the bottom and the weight is already pulling before you move.',
      'Hold the upright or the frame with the free hand, feet staggered, ribs down.',
      'With a fixed 10 to 20° bend in the elbow, raise the arm out and slightly forward until the upper arm is level with the floor.',
      'Lower all the way back across the body until the handle returns to the opposite hip, resisting the pull the whole way.',
    ],
    cues: [
      {
        label: 'Pulley height',
        text: 'Low. With the cable near horizontal to your hand at the bottom, the hardest point of the rep sits where the side delt is longest, which is the reason to pick a cable over a dumbbell.',
      },
      {
        label: 'Distance out',
        text: 'Stand far enough from the stack that the cable is loading your arm before the first rep starts. Close to the stack the cable hangs vertical at the bottom and you have built a worse dumbbell raise.',
      },
      {
        label: 'Start position',
        text: 'Begin with the hand at the opposite hip, not at your side. That extra adduction is range the delt gets loaded through.',
      },
      {
        label: 'Elbow leads',
        text: 'Elbow travels first and stays level with the hand. Hand rising first turns the arm into a longer reach and drops the shoulder out of the driving position.',
      },
      {
        label: 'Anchor the torso',
        text: 'One side loaded pulls you sideways. Hold the upright, pick your lean before the first rep and keep it identical on every one, or you are raising the arm by moving the body.',
      },
      {
        label: 'The way down',
        text: 'The last third of the lowering is where the cable pulls hardest. Take it slowly instead of letting it snatch the arm back to the hip.',
      },
    ],
    commonMistakes: [
      {
        label: 'Standing right next to the stack',
        why: 'The cable runs almost straight up at the bottom, so there is no load where the delt is stretched and the resistance curve collapses back into the dumbbell version.',
        fix: 'Take one more step out. You should feel the handle trying to drag your arm across your body before you raise it.',
      },
      {
        label: 'Leaning away from the stack to start the rep',
        why: 'Tipping the torso lifts the arm relative to the floor without the delt doing much, and it shortens the arc it works through.',
        fix: 'Free hand on the frame, brace, and let only the arm move. If the lean is the only way up, reduce the load.',
      },
      {
        label: 'Rowing the handle up with a bending elbow',
        why: 'Elbow flexion pulls the handle up the body instead of away from it, which is an upright row and hands the work to the traps.',
        fix: 'Set the elbow angle at the bottom and keep hand and elbow rising together, wide of the ribs.',
      },
    ],
  },
}

export default exercise
