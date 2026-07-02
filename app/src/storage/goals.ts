import AsyncStorage from '@react-native-async-storage/async-storage';
import type { CustomGoal } from '../goals/progress';

/**
 * Persistent custom goals (feature 7). The progress engine lives in goals/progress.ts.
 */
const KEY = 'customGoals:v1';

export async function listGoals(): Promise<CustomGoal[]> {
  const raw = await AsyncStorage.getItem(KEY);
  return raw ? (JSON.parse(raw) as CustomGoal[]) : [];
}

export async function addGoal(g: Omit<CustomGoal, 'id'>): Promise<CustomGoal> {
  const goal: CustomGoal = { ...g, id: `${Date.now()}` };
  const all = await listGoals();
  await AsyncStorage.setItem(KEY, JSON.stringify([...all, goal]));
  return goal;
}

export async function removeGoal(id: string): Promise<void> {
  const all = await listGoals();
  await AsyncStorage.setItem(KEY, JSON.stringify(all.filter((g) => g.id !== id)));
}
