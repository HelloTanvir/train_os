import type { CoreExercise } from '../types'

const exercise: CoreExercise = {
  slug: 'incline-barbell-press',
  name: 'Incline barbell press',
  movementPattern: 'INCLINE_PRESS',
  primaryMuscle: 'CHEST',
  secondaryMuscles: ['FRONT_DELT', 'TRICEPS'],
  equipment: 'BARBELL',
  fatigueCost: 3,
  isUnilateral: false,
  isStretchBiased: true,
  defaultRepRange: { low: 5, high: 10 },
  guide: {
    depth: 'FULL',
    steps: [
      'Set the bench between 30 and 45 degrees. Lower in that band favours the chest, higher favours the front delt.',
      'Set the hooks so you unrack with a short press from a nearly straight arm, not a long reach that drags your shoulder forward.',
      'Sit back until your hips wedge into the corner of the seat, plant both feet flat and wide, and pull your shoulder blades back and down into the pad.',
      'Unrack to over your shoulders. Breathe into the belly, pull the ribs down, and brace.',
      'Lower the bar to the top of your chest, just under the collarbones, until your forearms are vertical.',
      'Press up and slightly back so the bar finishes over your shoulder joints with the blades still flat on the pad.',
    ],
    cues: [
      {
        label: 'Bench angle',
        text: 'Thirty to forty-five degrees. EMG work does not agree on the peak for the clavicular pec — one five-angle study puts it at 30, a newer one above 40 — so treat it as a band. Under 30 you are pressing flat, over 45 the front delt takes the lift.',
      },
      {
        label: 'Scapular set',
        text: 'Blades pinned back and down against the pad before you unrack, and still there on the last rep. An incline pad invites the shoulders to slide forward, which hands the load to the front of the joint.',
      },
      {
        label: 'Touch point',
        text: 'Just below the collarbones. Touch lower and the bar sits a long way in front of your shoulders at the hardest part of the rep, and the shoulder has to travel behind the line of your torso to reach it.',
      },
      {
        label: 'Forearm angle',
        text: 'At the bottom the forearms should look vertical from the front and from the side. That is what actually sets your grip width and your tuck — for most builds the upper arms land somewhere between 45 and 70 degrees off the ribs.',
      },
      {
        label: 'Feet and hips',
        text: 'Feet flat, glutes down on the seat. Drive the floor away to wedge your torso into the bench, not to push yourself up it.',
      },
      {
        label: 'Lockout',
        text: 'Elbows straight over the shoulders, then stop. On an incline gravity is dragging you down the pad the whole time, so the shoulders slide upward as readily as they roll forward — if you can feel your back travelling on the pad at the top, the last inch came from your torso and not your arms.',
      },
    ],
    commonMistakes: [
      {
        label: 'Using the fixed 45 degree bench because it is the one that is free',
        why: 'Past roughly 45 degrees anterior deltoid activity climbs and upper pec activity falls, so a chest lift quietly becomes a shoulder lift.',
        fix: 'Use an adjustable bench set near 30 degrees. On the fixed bench, know you are doing a delt-heavy press and load it accordingly.',
      },
      {
        label: 'Touching the bar at the nipple line',
        why: 'That is the flat groove. On an incline it drives the shoulder into extension behind the torso and puts the bar at its longest lever from the joint.',
        fix: 'Move the touch point up to just under the collarbones. If it will not reach without pinching, drop the bench a few degrees rather than the bar.',
      },
      {
        label: 'Hips lifting off the seat as the set gets hard',
        why: 'Raising the hips flattens your torso relative to the bar, so the reps you fought hardest for land on the middle of the chest at an angle you never chose.',
        fix: 'Wedge the hips into the corner where the seat meets the backrest and keep the feet driving straight down, not forward.',
      },
      {
        label: 'Shoulders rolling forward at the bottom',
        why: 'A protracted shoulder loads the front of the capsule at the exact moment the weight is heaviest, and the pec loses the stretched position it should be pressing out of.',
        fix: 'Set the blades before you unrack and pull the bar down to your chest rather than letting it fall onto it.',
      },
    ],
  },
}

export default exercise
