import AsyncStorage from '@react-native-async-storage/async-storage';
import { PrHistory, PrEvent } from '../records/history';

/**
 * Persistent PR-progression log (round 70), appended when records are broken.
 */
const KEY = 'prHistory:v1';

export async function listPrHistory(): Promise<PrHistory> {
  const raw = await AsyncStorage.getItem(KEY);
  return raw ? (JSON.parse(raw) as PrHistory) : [];
}

export async function appendPrEvents(events: PrEvent[]): Promise<void> {
  if (events.length === 0) return;
  const all = await listPrHistory();
  await AsyncStorage.setItem(KEY, JSON.stringify([...all, ...events]));
}
