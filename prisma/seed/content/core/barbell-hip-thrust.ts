import type { CoreExercise } from '../types'

const exercise: CoreExercise = {
  slug: 'barbell-hip-thrust',
  name: 'Barbell hip thrust',
  movementPattern: 'HINGE',
  primaryMuscle: 'GLUTES',
  secondaryMuscles: ['HAMSTRINGS'],
  equipment: 'BARBELL',
  fatigueCost: 2,
  isUnilateral: false,
  defaultRepRange: { low: 8, high: 12 },
  guide: {
    depth: 'FULL',
    steps: [
      'Wedge a bench against a rack or wall so it cannot slide. A support 12 to 16 inches high suits most people; a standard gym bench is 17 to 18 inches, which is taller than ideal.',
      'Sit on the floor with your back against the bench edge and roll the bar up over your thighs into the hip crease. Use a thick pad.',
      'Slide up the bench until the edge sits just below your shoulder blades.',
      'Plant the feet about hip to shoulder width, toes turned out slightly, far enough forward that the shins will be vertical at the top.',
      'Fix your eyes on a spot on the wall ahead, chin tucked and ribs down. Take a breath into the belly and brace.',
      'Drive through the heels until the torso and thighs form a straight line, finish by tucking the pelvis under, then lower until the plates are just off the floor and reverse without bouncing.',
    ],
    cues: [
      {
        label: 'Bench contact',
        text: 'The bench edge sits just under the shoulder blades, and that is the point your torso pivots on. Too low and the edge digs into your ribs and forces the movement into your lower back; too high and you end up bracing the bar with your traps.',
      },
      {
        label: 'Foot placement',
        text: 'Set the feet so the shins are vertical at lockout, heels roughly under the knees. Closer than that shifts load to the quads, further away shifts it to the hamstrings.',
      },
      {
        label: 'Heels down',
        text: 'Press through the heels and keep them flat on the floor. Coming up onto the balls of your feet moves the work to the quads.',
      },
      {
        label: 'Knee path',
        text: 'Knees track out in line with the feet. Letting them collapse inward bleeds glute tension. Driving the knees out deliberately is a reasonable default — exercises that add abduction or external rotation do measure higher in the upper glute max — but no one has compared hip thrust foot rotations head to head, so treat it as a preference, not a setting.',
      },
      {
        label: 'Lockout',
        text: 'Finish by pulling the pubic bone toward your ribs. The glutes extend the hip and tilt the pelvis backward, so that tuck is the true end of the rep, and it is what stops your lower back arching to fake the last few inches.',
      },
      {
        label: 'Ribs and eyes',
        text: 'Ribs stay glued down and your gaze stays on the wall, so the neck flexes as the hips rise. Chest up here is the wrong cue: it hands the finish to your spinal erectors.',
      },
    ],
    commonMistakes: [
      {
        label: 'Finishing the rep with your lower back instead of your hips',
        why: 'Arching the lumbar spine lifts the bar higher without extending the hip any further. The erectors take the load, the glutes stop short, and the compression lands on the back of the spine. Lower back soreness after hip thrusts is nearly always this.',
        fix: 'Chin tucked, eyes forward, and end every rep with the pelvis tucked under. Expect the bar to travel a little less than it did — that shortfall was the arch.',
      },
      {
        label: 'Feet too far from your hips',
        why: 'The shins angle back at lockout, which turns it into a hamstring movement and stops you loading the glutes at the top of the range this lift exists to train.',
        fix: 'Walk the feet in until a phone video shows vertical shins at lockout, then mark where the heels sit.',
      },
      {
        label: 'Sitting into the bar at the bottom on a tall bench',
        why: 'On a bench above roughly 16 inches the plates reach the floor before your hips do, so you rest on the stack and reset each rep by arching.',
        fix: 'Either raise the barbell on mats or blocks under the plates, or stop the descent in mid-air just short of the floor and reverse there.',
      },
      {
        label: 'Stopping short of full hip extension',
        why: 'Glute activity peaks at full extension. Reps that stop early keep the load in the easier middle of the range.',
        fix: 'Take each rep to a straight line from knee to shoulder with the pelvis tucked. When you can no longer get there, the set is finished.',
      },
    ],
  },
}

export default exercise
