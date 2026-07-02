import AsyncStorage from '@react-native-async-storage/async-storage';
import type { FilterSpec } from '../collections/filter';

/**
 * Persistent saved collections (feature 7). Matching logic lives in collections/filter.ts.
 */
export interface SavedCollection {
  id: string;
  name: string;
  spec: FilterSpec;
}

const KEY = 'collections:v1';

export async function listCollections(): Promise<SavedCollection[]> {
  const raw = await AsyncStorage.getItem(KEY);
  return raw ? (JSON.parse(raw) as SavedCollection[]) : [];
}

export async function addCollection(name: string, spec: FilterSpec): Promise<SavedCollection> {
  const c: SavedCollection = { id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, name: name.trim() || 'Collection', spec };
  const all = await listCollections();
  await AsyncStorage.setItem(KEY, JSON.stringify([...all, c]));
  return c;
}

export async function removeCollection(id: string): Promise<void> {
  const all = await listCollections();
  await AsyncStorage.setItem(KEY, JSON.stringify(all.filter((c) => c.id !== id)));
}
