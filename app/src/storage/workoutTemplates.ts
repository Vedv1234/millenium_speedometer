import AsyncStorage from '@react-native-async-storage/async-storage';
import type { WorkoutTemplate } from '../workout/templates';

/**
 * Persistent workout-template library (feature 7). Logic lives in workout/templates.ts.
 */
const KEY = 'workoutTemplates:v1';

export async function listTemplates(): Promise<WorkoutTemplate[]> {
  const raw = await AsyncStorage.getItem(KEY);
  return raw ? (JSON.parse(raw) as WorkoutTemplate[]) : [];
}

export async function addTemplate(t: Omit<WorkoutTemplate, 'id'>): Promise<WorkoutTemplate> {
  const tmpl: WorkoutTemplate = { ...t, id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}` };
  const all = await listTemplates();
  await AsyncStorage.setItem(KEY, JSON.stringify([...all, tmpl]));
  return tmpl;
}

export async function removeTemplate(id: string): Promise<void> {
  const all = await listTemplates();
  await AsyncStorage.setItem(KEY, JSON.stringify(all.filter((t) => t.id !== id)));
}
