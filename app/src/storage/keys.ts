/**
 * Registry of AsyncStorage keys included in the app-data backup (round 60). Trips have
 * their own dedicated backup, so they are intentionally excluded here.
 */
export const AUX_KEYS: { key: string; label: string }[] = [
  { key: 'settings:v1', label: 'Settings' },
  { key: 'places:v1', label: 'Saved places' },
  { key: 'gear:v1', label: 'Gear' },
  { key: 'customGoals:v1', label: 'Custom goals' },
  { key: 'plannedWorkouts:v1', label: 'Planned workouts' },
  { key: 'routes:v1', label: 'Saved routes' },
  { key: 'profiles:v1', label: 'Recording profiles' },
  { key: 'bodyLog:v1', label: 'Body log' },
  { key: 'collections:v1', label: 'Collections' },
  { key: 'workoutTemplates:v1', label: 'Workout templates' },
];

export const AUX_KEY_NAMES = AUX_KEYS.map((k) => k.key);
