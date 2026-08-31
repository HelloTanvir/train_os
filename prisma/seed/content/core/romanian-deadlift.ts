import type { CoreExercise } from '../types'

const exercise: CoreExercise = {
  slug: 'romanian-deadlift',
  name: 'Romanian deadlift',
  movementPattern: 'HINGE',
  primaryMuscle: 'HAMSTRINGS',
  secondaryMuscles: ['GLUTES', 'BACK', 'LOWER_BACK'],
  equipment: 'BARBELL',
  fatigueCost: 3,
  isUnilateral: false,
  isStretchBiased: true,
  defaultRepRange: { low: 6, high: 12 },
  guide: {
    depth: 'FULL',
    steps: [
      'Set the bar in a rack just below hip height so you can stand it up without a full deadlift. Take two or three steps back, no more.',
      'Feet hip width, toes forward or turned out slightly. Grip just outside your thighs, bar touching the front of your legs.',
      'Unlock the knees and leave them there. That angle does not change again until the set ends.',
      'Breathe into the belly and brace. Squeeze your armpits shut and think about bending the bar ends toward you.',
      'Push the hips back and let the bar slide down your thighs. Shins stay near vertical, weight through the midfoot.',
      'Stop where the hamstring stretch runs out, then drive the hips forward and finish standing tall with the glutes squeezed.',
    ],
    cues: [
      {
        label: 'Knee angle',
        text: 'Unlocked, not bent. Coaches argue between roughly 8 and 20 degrees, and the number matters less than the knee holding still: a knee that keeps bending as you descend shortens the hamstring at the bottom end while you are trying to lengthen it at the top, and hands the drive out of the hole to your quads.',
      },
      {
        label: 'Hips back',
        text: 'Lead with the hips travelling backward, not the chest travelling down. If the hips do not move back, you are squatting the bar and the hamstrings never lengthen.',
      },
      {
        label: 'Bar contact',
        text: 'The bar drags down the front of your thighs the whole way. Every inch it drifts forward lengthens the lever on your hips and spine and pulls your weight onto your toes.',
      },
      {
        label: 'Depth',
        text: 'Hamstring stretch decides depth, not the floor. For most people that lands somewhere between the bottom of the knee and mid shin. The moment you need to round your back to go lower, you were already at the bottom.',
      },
      {
        label: 'Pelvis',
        text: 'Reach your tailbone up and back at the bottom. Holding that slight forward tilt of the pelvis is what keeps the load on the hamstrings; tucking the pelvis under drops the stretch and the tension with it.',
      },
      {
        label: 'Top position',
        text: 'Stand up stacked and stop. The hamstrings are at their shortest up here and barely holding anything, so the top of this lift is where you reset the breath, not a position to squeeze into. Leaning back only parks the bar behind your hips for the spine to carry.',
      },
    ],
    commonMistakes: [
      {
        label: 'Knees bending further as you go lower',
        why: 'The extra knee bend buys depth without lengthening the hamstrings, so the stretch you were chasing disappears and the quads take over the way up.',
        fix: 'Pick the knee angle standing upright and freeze it. Find depth by pushing the hips back instead. Standing a few inches in front of a bench so your shins cannot travel forward makes the error obvious.',
      },
      {
        label: 'Bar drifting away from your legs',
        why: 'The load moves further from your hips, so hip and spinal moment climb for the same weight. It is almost always the upper back giving out, or a grip starting to open.',
        fix: 'Keep the lats squeezed and the bar in contact with your thighs the whole descent. If your grip opens before your hamstrings are done, use straps.',
      },
      {
        label: 'Rounding the lower back to reach the floor',
        why: 'Once the lumbar spine flexes, the extra range comes from your spine rather than your hips, and spinal flexion adds no tension to the hamstrings.',
        fix: 'End the rep where the back would start to round. Set plates or blocks at that height and tap them like eggs you do not want to crack.',
      },
      {
        label: 'Overextending on the unrack or at the top',
        why: 'Arching to feel taller compresses the lumbar joints and starts every rep from a position you cannot brace against.',
        fix: 'Set your hips and ribs before you pull the bar out of the rack, take a belly breath into that position, and finish each rep upright rather than leaning back.',
      },
    ],
  },
}

export default exercise
