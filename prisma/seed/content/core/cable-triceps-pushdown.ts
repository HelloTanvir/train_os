import type { CoreExercise } from '../types'

const exercise: CoreExercise = {
  slug: 'cable-triceps-pushdown',
  name: 'Cable triceps pushdown',
  movementPattern: 'TRICEPS_PRESS',
  primaryMuscle: 'TRICEPS',
  secondaryMuscles: [],
  equipment: 'CABLE',
  fatigueCost: 1,
  isUnilateral: false,
  defaultRepRange: { low: 10, high: 15 },
  guide: {
    depth: 'FULL',
    steps: [
      'Set the pulley at head height or above, so the cable runs down past your chest rather than into it.',
      'Take the bar or rope with a grip about shoulder width, elbows bent to roughly 90°.',
      'Step back half a pace and hinge about 10° forward at the hips, feet staggered or hip width.',
      'Pin the upper arms vertical against your ribs and brace so the torso stops moving.',
      'Extend the elbows until the arms are straight, letting the hands travel out and down along the cable line.',
      'Let the forearms rise back to about 90° and stop there, before the elbows can drift forward.',
    ],
    cues: [
      {
        label: 'Elbow position',
        text: 'Upper arms vertical and touching your ribs, elbow acting as the only hinge. The moment the elbow travels forward the shoulder is sharing the rep and the triceps loses tension.',
      },
      {
        label: 'Stance and lean',
        text: 'Step back half a pace and lean about 10° from the hips so the cable is angled, not vertical. A vertical cable lines up with your forearm at lockout and the resistance falls away.',
      },
      {
        label: 'Resistance curve',
        text: 'The load peaks near the top, where your forearm is horizontal and furthest from the elbow. Reps are won there, so do not rush the first third of the push.',
      },
      {
        label: 'Full extension',
        text: 'Straighten the elbow completely on every rep. The last few degrees are cheap in effort and they are the range most people quietly delete as the set gets hard.',
      },
      {
        label: 'Shoulder position',
        text: 'Do not drive the elbows back behind your torso to finish. That is the lats joining in, and it shortens the triceps long head further at a point where it is already short.',
      },
      {
        label: 'Wrists',
        text: 'Knuckles in line with the forearm. Snapping the wrist over at the bottom makes the rep feel finished before the elbow is actually straight.',
      },
    ],
    commonMistakes: [
      {
        label: 'Leaning over the handle and pushing it down with body weight',
        why: 'Your bodyweight does the last half of each rep, so the triceps stops working exactly where the load was highest.',
        fix: 'Fix the torso angle at the start and hold it. If the chest dips to finish a rep, that set is over or the weight is too heavy.',
      },
      {
        label: 'Elbows creeping forward as the set goes on',
        why: 'The upper arm swings instead of the forearm, which cuts the elbow range and hands part of the work to the front delt.',
        fix: 'Press the elbows lightly into your sides and end the upward phase the instant they want to move. Shorter, cleaner range beats a longer swing.',
      },
      {
        label: 'Stopping the eccentric at 90° or higher every rep but never locking out',
        why: 'You train only the middle of the range, and the triceps has its best leverage on the elbow near full extension.',
        fix: 'Hold straight arms for a beat at the bottom of each rep. Drop the weight until that pause is possible.',
      },
    ],
  },
}

export default exercise
