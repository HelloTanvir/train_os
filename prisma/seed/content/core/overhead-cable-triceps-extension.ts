import type { CoreExercise } from '../types'

const exercise: CoreExercise = {
  slug: 'overhead-cable-triceps-extension',
  name: 'Overhead cable triceps extension',
  movementPattern: 'TRICEPS_STRETCH',
  primaryMuscle: 'TRICEPS',
  secondaryMuscles: [],
  equipment: 'CABLE',
  fatigueCost: 1,
  isUnilateral: false,
  isStretchBiased: true,
  defaultRepRange: { low: 10, high: 15 },
  guide: {
    depth: 'FULL',
    steps: [
      'Set the pulley low, around knee to hip height, and attach a rope.',
      'Face away from the stack with a rope end in each hand, thumbs back, and bring your hands up behind your head.',
      'Walk out until the cable is tight with your elbows still fully bent, then take a split stance with the front knee soft.',
      'Exhale and pull the ribs down so the lower back does not arch, then press the upper arms up beside your ears.',
      'Extend the elbows until the arms are straight overhead, hands travelling up and slightly forward along the cable line.',
      'Bend the elbows and let the hands sink behind and below your head until the triceps stretch, keeping the upper arms where they are.',
    ],
    cues: [
      {
        label: 'Upper arm angle',
        text: 'Upper arms beside your ears, near vertical. That overhead shoulder position is what puts the long head at length, and it is the only reason to do the lift this way.',
      },
      {
        label: 'Bottom position',
        text: 'Take the elbow past 90° until you feel the stretch under the shoulder blade side of the arm. The stretched end of the range is the part you came for.',
      },
      {
        label: 'Elbow width',
        text: 'Elbows about shoulder width and pointing forward. Letting them splay wide lets the shoulders swing the weight up and takes load off the elbow extensors.',
      },
      {
        label: 'Ribs down',
        text: 'Split stance, glutes on, ribs pulled toward the hips. Arching the lower back fakes the overhead position without actually flexing the shoulder any further.',
      },
      {
        label: 'Lockout',
        text: 'Straighten the elbows completely at the top. The cable keeps pulling there, so the last few degrees still cost something.',
      },
      {
        label: 'Cable line',
        text: 'Set up so the rope runs past the side of your head, not into the back of it. If you are fighting the rope for space, step further from the stack.',
      },
    ],
    commonMistakes: [
      {
        label: 'Elbows sliding down and forward as you tire',
        why: 'The upper arm drops from vertical toward the horizontal, the shoulder unflexes, and the long head is no longer being held at length. The set turns into a press.',
        fix: 'Freeze the elbows and use them as a reference point. If they will not stay beside your ears, the weight is too heavy.',
      },
      {
        label: 'Stopping the eccentric halfway',
        why: 'A half rep trains the same short range you would get with your arms at your sides, and this position has worse leverage for that.',
        fix: 'Lower until you feel a real stretch, then reverse. Reduce the load so the stretched position is something you can control.',
      },
      {
        label: 'Ribs flared and lower back arched to reach overhead',
        why: 'Shoulder flexion you do not have gets borrowed from the lumbar spine, so the arm position looks right in a mirror while the shoulder angle has not changed.',
        fix: 'Half kneel or use a split stance, exhale hard before the first rep, and accept a slightly less vertical arm.',
      },
    ],
  },
}

export default exercise
