import type { CoreExercise } from '../types'

const exercise: CoreExercise = {
  slug: 'incline-dumbbell-press',
  name: 'Incline dumbbell press',
  movementPattern: 'INCLINE_PRESS',
  primaryMuscle: 'CHEST',
  secondaryMuscles: ['FRONT_DELT', 'TRICEPS'],
  equipment: 'DUMBBELL',
  fatigueCost: 2,
  isUnilateral: false,
  isStretchBiased: true,
  defaultRepRange: { low: 6, high: 12 },
  guide: {
    depth: 'FULL',
    steps: [
      'Set the bench between 30 and 45 degrees and sit down upright with a dumbbell standing on each thigh.',
      'Kick one knee at a time to punch the dumbbells up as you lie back, so they arrive at shoulder height without your shoulders lifting them there.',
      'Plant your feet, pull the shoulder blades back and down into the pad, and take a breath with the ribs down.',
      'Press to straight arms over the shoulders, letting the dumbbells drift slightly towards each other on the way up.',
      'Lower along the same arc until your hands reach chest level and you feel the chest lengthen across the front of the shoulder.',
      'Stop while the blades are still flat on the pad, then press out of that depth.',
    ],
    cues: [
      {
        label: 'Bench angle',
        text: 'Thirty to forty-five degrees, and the evidence does not settle on a peak inside that band. What dumbbells add is a second dial: at any given bench angle you can still steer the arc, converging the bells harder to keep the upper chest working or pressing straighter up to hand more of it to the front delt. Set the bench first, then decide the arc.',
      },
      {
        label: 'Getting set',
        text: 'Dumbbells on the thighs, knee-kick them up as you lie back. Curling them from the floor at your sides puts the shoulder at end range with the load already hanging on it.',
      },
      {
        label: 'Depth',
        text: 'Go past where a bar would stop against your ribs. Hands can reach chest level or a little below because nothing bridges them. That extra range under stretch is the whole reason to hold two weights instead of one.',
      },
      {
        label: 'Elbow path',
        text: 'Forearms vertical under the dumbbells at the bottom, upper arms roughly 45 to 70 degrees off the ribs. Drift out to 90 and the shoulder carries its longest lever with the pec already fully lengthened.',
      },
      {
        label: 'Wrist stack',
        text: 'Handle in line with the forearm. A wrist folded back parks the load behind the joint, and your grip quits before your chest does.',
      },
      {
        label: 'Top of the rep',
        text: 'Straight arms over the shoulder joints, then stop. Banging the bells together adds nothing — the load runs straight down your arms up there — and it costs you the line for the next rep.',
      },
    ],
    commonMistakes: [
      {
        label: 'Stopping at the depth a barbell would stop at',
        why: 'You pay the stability cost of two independent weights and collect none of the range that justifies it, so the chest never reaches the lengthened position that makes this variation worth choosing.',
        fix: 'Lower until your hands are level with your chest. If you cannot slow the last few inches, the dumbbells are too heavy for that depth.',
      },
      {
        label: 'Elbows flaring straight out to the sides',
        why: 'At 90 degrees of abduction the shoulder holds the longest lever in the lift and the front of the joint absorbs what the pec should be absorbing.',
        fix: 'Point the elbows down and back at about 45 degrees off the torso and check that the forearms are vertical at the bottom.',
      },
      {
        label: 'Dumbbells drifting apart as fatigue sets in',
        why: 'A wider gap is a longer lever on the shoulder for the same weight, so the reps get harder in the joint rather than in the chest.',
        fix: 'Press the same converging arc every rep: down and slightly out, up and slightly in, finishing over the shoulder joints.',
      },
      {
        label: 'Hips arching off the bench to finish a rep',
        why: 'Arching rotates your torso back towards flat, so the last and heaviest reps are pressed at an incline you never set. With nothing bridging the two bells there is no bar path to warn you either — they simply track lower down your chest each rep.',
        fix: 'Keep the glutes on the seat and the ribs pulled down. Drive the feet into the floor rather than towards the bench.',
      },
    ],
  },
}

export default exercise
