import type { CoreExercise } from '../types'

const exercise: CoreExercise = {
  slug: 'seated-dumbbell-shoulder-press',
  name: 'Seated dumbbell shoulder press',
  movementPattern: 'VERTICAL_PRESS',
  primaryMuscle: 'FRONT_DELT',
  secondaryMuscles: ['TRICEPS'],
  equipment: 'DUMBBELL',
  fatigueCost: 2,
  isUnilateral: false,
  defaultRepRange: { low: 6, high: 12 },
  guide: {
    depth: 'FULL',
    steps: [
      'Set the backrest as upright as it goes, 80 to 90 degrees. Anything flatter and the upper chest starts taking the share you meant for the delts.',
      'Sit fully back so your hips meet the base of the pad, feet flat, with a dumbbell standing on each thigh.',
      'Kick one knee at a time to bring the dumbbells up to shoulder height as you settle your back against the pad.',
      'Start at about ear height with the elbows around 30 degrees forward of straight out to the side and the forearms vertical.',
      'Breathe in, pull the ribs down onto the pad, and press up and slightly in until the elbows are straight over your shoulders.',
      'Come back down the same path until the upper arms are level with the floor or just below, then press again.',
    ],
    cues: [
      {
        label: 'Backrest angle',
        text: 'Eighty to ninety degrees. Every notch you recline hands more of the press to the upper chest and takes it off the front delt, which is a different lift wearing this one as a costume.',
      },
      {
        label: 'Elbow plane',
        text: 'Elbows 30 to 45 degrees in front of your torso, never straight out to the sides. That is the plane your shoulder blade already sits in, so the joint has clearance and the front delt still does the pressing.',
      },
      {
        label: 'Forearm stack',
        text: 'Dumbbell directly over the elbow the whole way. If the elbows fall behind the hands the weight swings out in front of you and the delts spend the rep holding it there instead of moving it.',
      },
      {
        label: 'Depth',
        text: 'Down to upper arms parallel with the floor, or a shade below if the shoulder is happy there. Deeper than that and the joint runs out of room, so your back peels off the pad to find the difference.',
      },
      {
        label: 'Low back',
        text: 'Lower back flat against the pad from the first rep to the last. When it arches away, the top of the press is your spine leaning back rather than your arms going up.',
      },
      {
        label: 'Top of the rep',
        text: 'Elbows straight with the weights over the shoulder joints. Do not chase a clash overhead — that pulls them inside the shoulder line, where your arms have to hold the load out rather than stack under it.',
      },
    ],
    commonMistakes: [
      {
        label: 'Dropping the backrest a notch or two so the weight moves',
        why: 'Each notch back recruits more upper chest, so the number on the dumbbells climbs while the shoulders do less of the work than they did at the steeper setting.',
        fix: 'Set the pad at 80 to 90 degrees before you sit, and use the weight that works at that angle.',
      },
      {
        label: 'Elbows pinned straight out to the sides',
        why: 'Pressing in the pure frontal plane fights the plane your shoulder blade actually sits in, so the joint works at the edge of its comfortable range for the whole set. It is not the injury guarantee it is often sold as, but it is the first thing to change if the top of the shoulder aches afterwards.',
        fix: 'Bring the elbows forward about a hand width, far enough that you can see both of them in your peripheral vision, then press from there.',
      },
      {
        label: 'Lower back arching off the pad at lockout',
        why: 'That is the lumbar spine finishing a rep the shoulders could not, with the ribs flared and the load sitting behind the joint it was meant to load.',
        fix: 'Press the low back into the pad before the first rep and hold it there. If the last inch only appears when you arch, that inch is not yours yet.',
      },
    ],
  },
}

export default exercise
