import type { CoreExercise } from '../types'

const exercise: CoreExercise = {
  slug: 'dumbbell-lateral-raise',
  name: 'Dumbbell lateral raise',
  movementPattern: 'LATERAL_RAISE',
  primaryMuscle: 'SIDE_DELT',
  secondaryMuscles: [],
  equipment: 'DUMBBELL',
  fatigueCost: 1,
  isUnilateral: false,
  defaultRepRange: { low: 10, high: 15 },
  guide: {
    depth: 'FULL',
    steps: [
      'Stand tall with a dumbbell in each hand at your sides, feet hip width, knees soft.',
      'Set a small bend in each elbow, around 10 to 20°, and keep that angle fixed for the whole set.',
      'Point the arc about 20 to 30° forward of straight out to the side, so the arm travels in the plane of your shoulder blade.',
      'Raise both arms by leading with the elbows, hand and elbow arriving level with each other.',
      'Stop when the upper arm is level with the floor. Hand flat, thumb no lower than the little finger.',
      'Lower under control to an inch off your thighs, then start the next rep without a bounce.',
    ],
    cues: [
      {
        label: 'Lead the elbow',
        text: 'The elbow travels first and the hand follows. If the hand gets there first you have turned an abduction into a reach and the delt gives up leverage.',
      },
      {
        label: 'Hand rotation',
        text: 'Keep the hand roughly flat, palm down, wrist neutral. Pouring the water out at the top rolls the arm inward, which costs the side delt leverage at the point in the range it should be working hardest. The old claim that it pinches the cuff tendons has not held up — imaging finds no difference in the space under the acromion between thumbs-up and thumbs-down — so treat this as a leverage cue, not a safety one.',
      },
      {
        label: 'Resistance curve',
        text: 'A dumbbell loads the delt in proportion to how far out the arm is, so the bottom third is nearly free and the last 30° is the whole exercise. Cutting the top short cuts the set short.',
      },
      {
        label: 'Top of the range',
        text: 'Stop around shoulder height. Coaches split on going higher: past horizontal the scapula upward rotates and the traps take the extra, and whether that is a cost or just more shoulder work is not settled. If you go higher, go there without a shrug.',
      },
      {
        label: 'Torso still',
        text: 'Ribs down, no rocking. The arm should be the only thing moving, because the torso can only help you through the top half, which is the half that matters.',
      },
      {
        label: 'Shoulder down',
        text: 'Keep the neck long and the collarbone level as the arm rises. If the shoulder rides up first the trap has shortened the arc before the delt did any of it.',
      },
    ],
    commonMistakes: [
      {
        label: 'Heaving the weight up with the hips',
        why: 'Momentum carries the dumbbell through the top of the arc, which is exactly where the delt has the longest lever and the most to do. You skip the only hard part.',
        fix: 'Drop the weight until the arm can start the rep from a dead stop with the torso locked. Feet planted, no dip and drive.',
      },
      {
        label: 'Shrugging as the arm comes up',
        why: 'Elevating the scapula lifts the arm for free, so the delt covers less range under load and the neck ends the set tight.',
        fix: 'Set the shoulders down before the first rep and think of pushing the dumbbell away sideways rather than lifting it up.',
      },
      {
        label: 'Turning the thumbs down at the top',
        why: 'Internal rotation at the end of the range puts the side delt in a worse position to hold the arm out, so the trap picks up what it drops.',
        fix: 'Finish with the hand flat and the knuckles up, little finger level with the thumb, not above it.',
      },
      {
        label: 'Elbow opening and closing through the rep',
        why: 'Bending the arm near the top shortens the lever right where the load should peak, so the rep feels easier because it is easier.',
        fix: 'Lock the elbow angle at the start. If it has to open to finish the rep, the dumbbell is too heavy.',
      },
    ],
  },
}

export default exercise
