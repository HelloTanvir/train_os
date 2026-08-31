import type { CoreExercise } from '../types'

const exercise: CoreExercise = {
  slug: 'standing-calf-raise',
  name: 'Standing calf raise',
  movementPattern: 'CALF',
  primaryMuscle: 'CALVES',
  secondaryMuscles: [],
  equipment: 'MACHINE',
  fatigueCost: 1,
  isUnilateral: false,
  isStretchBiased: true,
  defaultRepRange: { low: 8, high: 15 },
  guide: {
    depth: 'FULL',
    steps: [
      'Set the shoulder pads so you have to dip slightly to get under them, then can stand tall with the knees locked straight.',
      'Put the balls of your feet on the front edge of the platform, feet hip width, toes pointing straight ahead. Heels hang in air.',
      'Stand up to lift the stack off its rest. Knees straight, hips stacked over your ankles, ribs down.',
      'Lower the heels as far below the platform edge as the ankles allow, roughly 20° past flat.',
      'Stop dead at the bottom for a full second, then drive up through the balls of the feet to full plantarflexion.',
      'Hold the top for a beat, then lower under control instead of dropping into the next rep.',
    ],
    cues: [
      {
        label: 'Knees straight',
        text: 'Lock the knees and leave them locked. The gastrocnemius crosses the knee, so a soft bent knee slackens it and hands the set to the soleus — which is what the seated machine is for.',
      },
      {
        label: 'Foot placement',
        text: 'Balls of the feet on the platform edge, heels free. Stand too far back and the platform blocks the heel before you reach the stretch.',
      },
      {
        label: 'Bottom pause',
        text: 'Come to a dead stop with the heels at their lowest. Without it the Achilles stores the drop and springs you back up, so the tendon does the first part of the rep instead of the muscle.',
      },
      {
        label: 'Body line',
        text: 'Ear, hip and ankle in one line. If the hips drift back the pad rises because you hinged, and the ankle travels less than it should.',
      },
      {
        label: 'Top of the rep',
        text: 'Push all the way onto the big toe. Rolling out to the little-toe edge is your ankle escaping the last part of the range.',
      },
      {
        label: 'Toe angle',
        text: 'Straight ahead is the default. Turning the toes out slightly biases the inner head and turning them in biases the outer, but the difference is small — do not trade range of motion for it.',
      },
    ],
    commonMistakes: [
      {
        label: 'Bouncing out of the bottom',
        why: 'The stretch reflex and Achilles recoil launch the rep, so the calves skip the loaded stretched position where most of the growth happens.',
        fix: 'Pause a full second at the bottom of every rep. Cut the weight to whatever lets you do that.',
      },
      {
        label: 'Soft, bobbing knees',
        why: 'Every degree of knee bend shortens the gastrocnemius and drops its leverage, so you get a seated calf raise while standing up.',
        fix: 'Lock the knees before the first rep and check them mid-set. If they keep folding, the load is too heavy.',
      },
      {
        label: 'Heels never drop below the toes',
        why: 'Cutting the bottom leaves out the lengthened half of the range, which is the half that grows calves.',
        fix: 'Strip weight until the heel clears the platform edge and sinks fully on every rep, and stop the set when it stops happening.',
      },
      {
        label: 'Piking at the hips to lever the pad up',
        why: 'The shoulder pad rises from hip and trunk extension, so the load never routes through the ankle at all.',
        fix: 'Squeeze the glutes and keep the body one straight line. Only the ankle joint moves.',
      },
    ],
  },
}

export default exercise
