import AsyncStorage from '@react-native-async-storage/async-storage';
import type { PlannedWorkout } from '../plan/scheduled';

/**
 * Persistent planned-workout calendar (feature 7). Logic lives in plan/scheduled.ts.
 */
const KEY = 'plannedWorkouts:v1';

export async function listPlanned(): Promise<PlannedWorkout[]> {
  const raw = await AsyncStorage.getItem(KEY);
  return raw ? (JSON.parse(raw) as PlannedWorkout[]) : [];
}

export async function addPlanned(p: Omit<PlannedWorkout, 'id' | 'done'>): Promise<PlannedWorkout> {
  const plan: PlannedWorkout = { ...p, id: `${Date.now()}`, done: false };
  const all = await listPlanned();
  await AsyncStorage.setItem(KEY, JSON.stringify([...all, plan]));
  return plan;
}

export async function setPlannedDone(id: string, done: boolean): Promise<void> {
  const all = await listPlanned();
  await AsyncStorage.setItem(KEY, JSON.stringify(all.map((p) => (p.id === id ? { ...p, done } : p))));
}

export async function removePlanned(id: string): Promise<void> {
  const all = await listPlanned();
  await AsyncStorage.setItem(KEY, JSON.stringify(all.filter((p) => p.id !== id)));
}
