import type { CoreExercise } from '../types'

const exercise: CoreExercise = {
  slug: 'single-arm-dumbbell-row',
  name: 'Single-arm dumbbell row',
  movementPattern: 'HORIZONTAL_PULL',
  primaryMuscle: 'BACK',
  secondaryMuscles: ['BICEPS', 'REAR_DELT'],
  equipment: 'DUMBBELL',
  fatigueCost: 2,
  isUnilateral: true,
  defaultRepRange: { low: 8, high: 12 },
  guide: {
    depth: 'FULL',
    steps: [
      'Stand the dumbbell on the floor beside a flat bench, roughly where your shoulder will end up.',
      'Put your left hand and left knee on the bench: hand under the shoulder, knee under the hip. Right foot on the floor, behind you and out to the side.',
      'Set your torso close to parallel with the floor and square your hips so both hip bones point straight down.',
      'Take the dumbbell with a neutral grip. Let the arm hang straight and the shoulder blade travel toward the floor.',
      'Pull your elbow up and back, close to your ribs, until the dumbbell reaches your lower ribs.',
      'Lower until the arm is fully straight and the shoulder blade has reached forward again. Nothing else moves.',
    ],
    cues: [
      {
        label: 'Hips square',
        text: 'A load on one side wants to twist you, and the twist is easy to miss from the outside because the lumbar spine has very little rotation to give in the first place — a few degrees, and it is the thoracic spine and hips that supply the rest. Keep both hip bones pointed at the floor and judge it on film rather than by feel.',
      },
      {
        label: 'Elbow path',
        text: 'No bar and no machine to hold the line, so the elbow goes wherever you let it. Brushing past the ribs keeps the lat and teres major on it; drifting out to shoulder height hands the rep to the rear delt and mid back. This is the one row where you can watch your own elbow — turn your head and check it, because you are moving the elbow, not the hand.',
      },
      {
        label: 'Torso angle',
        text: 'Near horizontal. As your chest rises toward vertical, gravity stops opposing the direction you are pulling and the top half of the rep unloads itself.',
      },
      {
        label: 'Bottom of the rep',
        text: 'Let the arm hang all the way straight and let the shoulder blade come forward with it. That reach is where the lat is loaded at its longest, and it is the first thing people cut.',
      },
      {
        label: 'Top of the rep',
        text: 'Stop when the dumbbell meets your lower ribs and your upper arm is in line with your torso. Further back rolls the shoulder forward and swaps the lat out for the rear delt.',
      },
      {
        label: 'Bench hand',
        text: 'It supports you, it does not push. Press hard through it and your torso rises through every rep, shortening the range without you noticing.',
      },
    ],
    commonMistakes: [
      {
        label: 'Torso twisting open as the dumbbell comes up',
        why: 'The rotation makes the pull look longer while the shoulder actually travels less, and the twisting load lands on a lumbar spine that has very little rotation range to give.',
        fix: 'Take weight off and stop each rep at the point where the hip on the working side would start to turn upward. Widen the floor foot to give yourself a broader base.',
      },
      {
        label: 'Heaving the weight with the hips',
        why: 'The hips launch the dumbbell and the arm only catches it near the top. The back is loaded for a fraction of the rep and the heaviest part of the range is skipped entirely.',
        fix: 'Start every rep from a dead hang with the arm straight and no countermovement. If it will not leave the floor without a hip snap, it is too heavy.',
      },
      {
        label: 'Rowing the dumbbell to the hip',
        why: 'Past the ribs the lat is already shortened and out of leverage, so the extra travel comes from the shoulder rolling forward rather than from the back working.',
        fix: 'Aim the dumbbell at your lower ribs and finish there. Think elbow to the ceiling, not elbow to the back pocket.',
      },
      {
        label: 'Chest drifting upright as the set goes on',
        why: 'Raising the torso shortens the lever arm on the dumbbell, so the reps get easier while feeling harder, and the range at the bottom quietly shrinks.',
        fix: 'Pick a spot on the floor a foot ahead of the bench and keep your eyes on it. If your torso still climbs, the load is over what your position can hold.',
      },
    ],
  },
}

export default exercise
