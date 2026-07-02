import AsyncStorage from '@react-native-async-storage/async-storage';
import type { BodyEntry } from '../body/log';

/**
 * Persistent body-metrics log (feature 9). Analysis lives in body/log.ts.
 */
const KEY = 'bodyLog:v1';

export async function listBodyEntries(): Promise<BodyEntry[]> {
  const raw = await AsyncStorage.getItem(KEY);
  return raw ? (JSON.parse(raw) as BodyEntry[]) : [];
}

export async function addBodyEntry(weightKg: number, restingHr?: number, t = Date.now()): Promise<void> {
  const all = await listBodyEntries();
  await AsyncStorage.setItem(KEY, JSON.stringify([...all, { t, weightKg, restingHr }]));
}

export async function removeBodyEntry(t: number): Promise<void> {
  const all = await listBodyEntries();
  await AsyncStorage.setItem(KEY, JSON.stringify(all.filter((e) => e.t !== t)));
}
