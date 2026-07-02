import AsyncStorage from '@react-native-async-storage/async-storage';
import type { RouteSignature } from '../routes/signature';

/**
 * Persistent saved routes (feature 7) — named signatures used to group repeat trips
 * into a local "segment" library with attempt leaderboards.
 */
export interface SavedRoute {
  id: string;
  name: string;
  signature: RouteSignature;
}

const KEY = 'routes:v1';

export async function listRoutes(): Promise<SavedRoute[]> {
  const raw = await AsyncStorage.getItem(KEY);
  return raw ? (JSON.parse(raw) as SavedRoute[]) : [];
}

export async function addRoute(name: string, signature: RouteSignature): Promise<SavedRoute> {
  const route: SavedRoute = { id: `${Date.now()}`, name: name.trim() || 'Route', signature };
  const all = await listRoutes();
  await AsyncStorage.setItem(KEY, JSON.stringify([...all, route]));
  return route;
}

export async function removeRoute(id: string): Promise<void> {
  const all = await listRoutes();
  await AsyncStorage.setItem(KEY, JSON.stringify(all.filter((r) => r.id !== id)));
}
