import type { CoreExercise } from '../types'

const exercise: CoreExercise = {
  slug: 'dumbbell-bench-press',
  name: 'Flat dumbbell press',
  movementPattern: 'HORIZONTAL_PRESS',
  primaryMuscle: 'CHEST',
  secondaryMuscles: ['TRICEPS', 'FRONT_DELT'],
  equipment: 'DUMBBELL',
  fatigueCost: 2,
  isUnilateral: false,
  isStretchBiased: true,
  defaultRepRange: { low: 6, high: 12 },
  guide: {
    depth: 'FULL',
    steps: [
      'Sit on the end of the bench with a dumbbell stood on each knee, close to your hips.',
      'Kick one knee at a time and lie back with the movement, so the dumbbells arrive over your chest with your legs, not your shoulders.',
      'Set your shoulder blades back and down into the bench, feet flat, chest up.',
      'Press to the top with the dumbbells over your shoulder joints, palms facing forward or turned slightly in, wrists stacked over the elbows.',
      'Lower with the elbows at roughly 45 degrees from the torso until the handles are level with the chest or a little below it — as deep as the shoulder allows without it rolling forward.',
      'Press back along the same arc and stop just short of the bells touching. To finish the set, bring them onto your chest, tuck your chin and sit up as your knees take them.',
    ],
    cues: [
      {
        label: 'Bottom position',
        text: 'This is why you chose dumbbells: the handles can travel below the line a bar would stop at, so the pec is loaded at greater length. Take the depth the shoulder gives you and no more.',
      },
      {
        label: 'Elbow angle',
        text: 'About 45 degrees from the torso at the bottom. Flared to 90 the shoulder is at end range with an unsupported weight over it; tucked to the ribs the triceps take over.',
      },
      {
        label: 'Wrist stack',
        text: 'Keep the handle over the elbow and the wrist in line with the forearm. Let the wrists bend back and the bells drift out wide and you are holding a longer lever than you can press.',
      },
      {
        label: 'Blades stay set',
        text: 'Each arm is loaded independently, so a shoulder that creeps forward at the bottom takes the stretch through the joint instead of the pec. Hold both blades down against the bench for the whole set.',
      },
      {
        label: 'Top of the rep',
        text: 'Stop just before the dumbbells meet. Gravity pulls straight down, so travelling further inwards adds nothing but a place to rest.',
      },
      {
        label: 'Legs',
        text: 'Feet flat and pushing lightly into the floor. Loose legs let the torso rock under two independently moving weights, and every wobble is force you did not put into the press.',
      },
    ],
    commonMistakes: [
      {
        label: 'Curling the dumbbells up into position',
        why: 'You lift them with the front delts and biceps from the weakest position available, lying flat. Most dumbbell press injuries happen before the first rep.',
        fix: 'Dumbbells on the knees, kick them back one at a time and lie down with the movement. Reverse it to put them away.',
      },
      {
        label: 'Elbows drifting wide of the hands at the bottom',
        why: 'The forearms stop being vertical, so part of the load turns into a torque your wrist and shoulder hold rather than force into the press.',
        fix: 'Watch one arm on the next set and lower until the handle sits directly above the elbow, then press from there.',
      },
      {
        label: 'Stopping at bar depth',
        why: 'Cutting the descent where a barbell would touch gives you all the stability cost of dumbbells and none of the extra range that justified them.',
        fix: 'Drop the weight until you can lower the handles to chest level under control on every rep.',
      },
    ],
  },
}

export default exercise
