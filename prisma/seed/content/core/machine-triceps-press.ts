import type { CoreExercise } from '../types'

const exercise: CoreExercise = {
  slug: 'machine-triceps-press',
  name: 'Machine triceps press',
  movementPattern: 'TRICEPS_PRESS',
  primaryMuscle: 'TRICEPS',
  secondaryMuscles: [],
  equipment: 'MACHINE',
  fatigueCost: 1,
  isUnilateral: false,
  defaultRepRange: { low: 10, high: 15 },
  guide: {
    depth: 'CUES_ONLY',
    cues: [
      {
        label: 'Elbow alignment',
        text: 'Set the seat so your elbow sits on the machine pivot with the upper arm flat along the pad. An elbow behind the axis means the first inch of every rep comes from your shoulder rolling forward.',
      },
      {
        label: 'Torso pressure',
        text: 'Shoulders stay back on the pad and the upper arms stay pinned. Lean your bodyweight into the handles and it becomes a chest press that happens to end with your arms straight.',
      },
      {
        label: 'Full range',
        text: 'Finish every rep with the arm properly straight, and come back until the forearm is folded close to the upper arm. The stack never forces you to the bottom, so half reps are the default here unless you decide otherwise.',
      },
      {
        label: 'Long head trade-off',
        text: 'Fixed path, elbow on a pad, upper arm pinned to your side — nothing here asks anything of your balance, so the triceps is the only link in the chain that can give out. The cost is the long head, which spends the entire set at the short end of its range because your arm never goes overhead.',
      },
    ],
  },
}

export default exercise
