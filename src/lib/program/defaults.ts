import type { Constraints } from './constraints'

/**
 * What the constraints form opens on.
 *
 * Four days at an hour is the most common shape a working week takes, and a fully equipped
 * gym is the assumption that produces the fewest surprises — a user who has less will
 * remove what they do not have, which is a smaller task than adding everything they do.
 */
export const DEFAULT_CONSTRAINTS: Constraints = {
  plan: 'BALANCED',
  daysPerWeek: 4,
  sessionMinutes: 60,
  availableEquipment: ['BARBELL', 'DUMBBELL', 'MACHINE', 'CABLE', 'BODYWEIGHT'],
  priorityMuscles: [],
  experience: 'INTERMEDIATE',
  supersets: true,
  trisets: false,
  dropSets: false,
  excludedExerciseIds: [],
}
