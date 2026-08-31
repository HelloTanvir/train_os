import type { CoreExercise } from '../types'

const exercise: CoreExercise = {
  slug: 'weighted-dip',
  name: 'Weighted dip',
  movementPattern: 'HORIZONTAL_PRESS',
  primaryMuscle: 'CHEST',
  secondaryMuscles: ['TRICEPS', 'FRONT_DELT'],
  equipment: 'BODYWEIGHT',
  fatigueCost: 2,
  isUnilateral: false,
  isStretchBiased: true,
  defaultRepRange: { low: 6, high: 12 },
  guide: {
    depth: 'FULL',
    steps: [
      'Use bars a little wider than your shoulders. Much wider and the bottom position forces the shoulders out into abduction they have to hold under load.',
      'Hang the weight from a dip belt so the plates sit in front of your hips, or pinch a dumbbell between crossed ankles.',
      'Step or jump to support with the elbows locked, then pull your shoulders down away from your ears and hold them there.',
      'Bend the knees and let the feet trail behind you, then tip the chest forward around 25 to 30 degrees. That lean is what makes this a chest exercise.',
      'Lower with the elbows travelling back and only slightly out, until the upper arms are at least parallel to the floor and the shoulder is level with or just below the elbow.',
      'Press back up on the same line, holding the forward lean, and finish with straight elbows and the shoulders still pulled down.',
    ],
    cues: [
      {
        label: 'Torso lean',
        text: 'The variable that decides which muscle gets the work. Upright and the triceps and front delts press you up; leaning the chest forward around 30 degrees puts the pecs in a pressing and adducting position.',
      },
      {
        label: 'Shoulders down',
        text: 'Pull the shoulders away from the ears before you descend and keep them there at the bottom. Let them ride up and the head of the humerus jams upwards at the deepest, most loaded point of the rep.',
      },
      {
        label: 'Depth',
        text: 'Upper arms to parallel or a shade past. Deeper than that and the extra range comes from the shoulder sliding into extension, where the joint capsule takes the load instead of the chest.',
      },
      {
        label: 'Elbow path',
        text: 'Back and slightly out, roughly in line with where your chest is pointing. Flaring the elbows out to the sides shifts the work to the front delt and squeezes the shoulder at the bottom.',
      },
      {
        label: 'Load placement',
        text: 'Belt plates hanging in front pull you into the lean and suit chest work. A dumbbell between the ankles keeps you more upright, which sends the work back to the triceps.',
      },
    ],
    commonMistakes: [
      {
        label: 'Dipping bolt upright',
        why: 'With the torso vertical the arms move straight down beside the ribs and the pecs never get to adduct. It becomes a triceps and front-delt press with a chest exercise written next to it.',
        fix: 'Bend the knees, let the feet drift behind you and lead with the chest so your head travels forward of the bars as you descend.',
      },
      {
        label: 'Shrugging up at the bottom',
        why: 'The shoulder blades ride towards the ears at the point where the load is highest, so the joint takes the stretch and the pec unloads.',
        fix: 'Pull the shoulders down as you take support on the bars, and treat losing that position as the end of the set rather than the weight running out.',
      },
      {
        label: 'Half reps once the belt goes on',
        why: 'The top half of a dip is the easy half. Cutting the descent removes the stretched position that makes the dip worth loading in the first place.',
        fix: 'Take weight off until every rep reaches upper arms parallel, then build back up from there.',
      },
      {
        label: 'Letting the plates swing',
        why: 'A swinging belt turns the bottom into a catch. You end up chasing the load forwards and backwards instead of pressing straight against it.',
        fix: 'Shorten the chain so the plates hang close to your hips, and start from a dead stop rather than jumping into the first rep.',
      },
    ],
  },
}

export default exercise
