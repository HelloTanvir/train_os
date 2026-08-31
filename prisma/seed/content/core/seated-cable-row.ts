import type { CoreExercise } from '../types'

const exercise: CoreExercise = {
  slug: 'seated-cable-row',
  name: 'Seated cable row',
  movementPattern: 'HORIZONTAL_PULL',
  primaryMuscle: 'BACK',
  secondaryMuscles: ['BICEPS', 'REAR_DELT'],
  equipment: 'CABLE',
  fatigueCost: 1,
  isUnilateral: false,
  defaultRepRange: { low: 8, high: 12 },
  guide: {
    depth: 'FULL',
    steps: [
      'Pick the handle first. A close neutral V-grip keeps the elbows near your ribs; a long straight bar puts them out at shoulder height.',
      'Sit down, feet flat on the plate, knees softly bent. Locked-out legs pull the hamstrings tight and stop you reaching forward.',
      'Sit tall and reach for the handle. If you cannot get the arms straight without the stack bottoming out, slide back on the seat.',
      'Reach forward and let your shoulder blades travel around the ribcage. Your lower back does not move.',
      'Pull the handle to the bottom of your sternum, elbows tracking back, torso fixed where it started.',
      'Let the handle travel out until the arms are straight again, without letting the stack yank them.',
    ],
    cues: [
      {
        label: 'Torso angle',
        text: 'Pick an angle at the start and hold it for every rep. The lean back is where reps go when it gets hard, and every degree of it is work your hips did instead of your back.',
      },
      {
        label: 'Elbow path',
        text: 'Elbows near the ribs makes this shoulder extension and biases the lats and teres major. Elbows out around shoulder height makes it horizontal extension and biases rear delts, rhomboids and mid traps. The handle you chose largely sets this, so choose deliberately.',
      },
      {
        label: 'Contact point',
        text: 'Pull to the bottom of the sternum for the lat-biased version, to the upper abdomen with elbows out for the upper-back version. A handle that wanders up and down between reps trains neither well.',
      },
      {
        label: 'Scapular reach',
        text: 'At the front, the shoulder blades slide forward around the ribcage while the ribs stay stacked over the hips. Extra range bought by rounding the lower back adds nothing at the shoulder and loads the spine flexed.',
      },
      {
        label: 'Finish',
        text: 'Stop when the handle touches your sternum. Nothing is braced behind you to catch a shoulder that rolls forward, so if you keep hauling, the extra inch comes out of the joint rather than the lat, which ran out of leverage the moment the handle arrived.',
      },
      {
        label: 'Knees',
        text: 'Soft bend, and they stay bent. If they straighten as the handle comes in, your legs are pressing the seat away and the load is no longer on your back.',
      },
    ],
    commonMistakes: [
      {
        label: 'Leaning back to finish the rep',
        why: 'Hip extension and the spinal erectors move the load while the arms just hold on. Your back muscles do less work at exactly the position where they could do the most.',
        fix: 'Set your chest angle before the first rep and keep it there. If the last reps need a lean to complete, the stack is too heavy.',
      },
      {
        label: 'Rounding forward to reach further',
        why: 'The extra distance comes from lumbar flexion, not from the shoulder blades, so the target muscles never see it and the spine takes the load in its least tolerant position.',
        fix: 'Reach with the shoulder blades only. Keep the ribcage stacked over the pelvis and stop the reach where the lower back would start to give.',
      },
      {
        label: 'Letting the stack snap the arms out',
        why: 'The way back is where the back muscles are loaded at their longest. Firing the handle out spends that part of the rep for nothing and jolts the shoulder at the end of the range.',
        fix: 'Resist the handle on the way out so the plates settle rather than clack, and let the arms reach full length before pulling again.',
      },
      {
        label: 'Driving through the footplate',
        why: 'Pushing the legs away adds load to the stack that your back never lifted. The number on the pin climbs while the training stimulus does not.',
        fix: 'Set the knees at a soft bend and hold that angle for the whole set. If they extend on the pull, drop the weight.',
      },
    ],
  },
}

export default exercise
