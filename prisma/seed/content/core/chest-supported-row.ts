import type { CoreExercise } from '../types'

const exercise: CoreExercise = {
  slug: 'chest-supported-row',
  name: 'Chest-supported row',
  movementPattern: 'HORIZONTAL_PULL',
  primaryMuscle: 'BACK',
  secondaryMuscles: ['BICEPS', 'REAR_DELT'],
  equipment: 'MACHINE',
  fatigueCost: 1,
  isUnilateral: false,
  defaultRepRange: { low: 8, high: 12 },
  guide: {
    depth: 'FULL',
    steps: [
      'Set the seat so the handles sit level with the bottom of your sternum. Higher and the pull becomes a shrug.',
      'Set the pad so its top edge lands just below your collarbones, clear of your throat.',
      'Feet flat on the platform, chest into the pad. Take the handles with your arms fully straight.',
      'Let your shoulder blades reach forward around your ribcage at the front of the rep.',
      'Drive your elbows back, pulling the shoulder blades back and down as the handles move.',
      'Stop when the handles reach your torso, then let your arms straighten again without letting the plates clack down.',
    ],
    cues: [
      {
        label: 'Seat height',
        text: 'Handles level with the bottom of the sternum. Set too high, your shoulders rise and the upper traps take the rep; set too low, you row into your hips and the range shortens.',
      },
      {
        label: 'Elbow path',
        text: 'Most of these machines hang two sets of handles, and picking between them is the real decision. The low neutral pair keeps the elbows brushing your ribs and loads the lats and teres major; the wide overhand pair puts them out at shoulder height for the rear delts, rhomboids and mid traps. Once your chest is against the pad you cannot drift between the two mid-set the way you can free-standing, so take the grip that matches what you came for.',
      },
      {
        label: 'Chest on the pad',
        text: 'The pad is what removes your lower back from the lift. The moment your chest lifts off it, your spinal erectors are back in and the load has moved off the target.',
      },
      {
        label: 'Scapular travel',
        text: 'Let the shoulder blades slide forward at the front and pull back at the finish. Locking them retracted the whole way keeps more tension on the mid traps, but you trade away range at the stretched end. Full travel is the better default unless you train scapular retraction directly elsewhere.',
      },
      {
        label: 'Pad angle',
        text: 'If the pad angle adjusts, nearer 30° lowers the pull line and favours the lats; nearer 45° raises it toward the upper back but makes shrugging easier to fall into. Neither is settled, so choose by what you want worked.',
      },
      {
        label: 'End of the pull',
        text: 'Finish when the handles touch you. Hauling the elbows further behind your torso rolls the shoulder forward off the pad and hands the work to the rear delt.',
      },
    ],
    commonMistakes: [
      {
        label: 'Chest peels off the pad near the top',
        why: 'You have swapped the chest support for a small back extension. The load moves through your lumbar spine instead of your back muscles, and the machine stops doing the one thing it was chosen for.',
        fix: 'Take weight off and press your sternum into the pad from the first rep. If the chest still lifts, the handles are being pulled too far back.',
      },
      {
        label: 'Shoulders rising toward the ears',
        why: 'That is scapular elevation, not retraction. The upper traps absorb the pull and the muscles between the shoulder blades get less of it.',
        fix: 'Lower the seat until the handles line up with the bottom of your sternum, then think of pulling the shoulder blades down and back, not up.',
      },
      {
        label: 'Half reps at the front',
        why: 'The arms never straighten, so the back never reaches its long position. The stretched end of the range is the part you are cutting.',
        fix: 'Let the handles travel out until your elbows are locked and your shoulder blades have reached forward, then start the next rep from there.',
      },
      {
        label: 'Rowing with the hands',
        why: 'A crushing grip and an early elbow bend make the forearms and biceps the limit. The set ends while the back still has work left in it.',
        fix: 'Hook the fingers around the handle rather than squeezing it, and think about driving the elbow back. The hand just holds on.',
      },
    ],
  },
}

export default exercise
