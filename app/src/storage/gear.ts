import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Persistent gear/equipment (round 38): shoes, bikes, etc. Trips reference gear by id;
 * mileage is computed from the trips that use each piece.
 */
export type GearType = 'shoes' | 'bike' | 'other';
export interface Gear {
  id: string;
  name: string;
  type: GearType;
  lifetimeM: number; // expected lifespan in metres, 0 = none
  serviceIntervalM: number; // service every N metres, 0 = none
  retired: boolean;
}

const KEY = 'gear:v1';

export async function listGear(): Promise<Gear[]> {
  const raw = await AsyncStorage.getItem(KEY);
  return raw ? (JSON.parse(raw) as Gear[]) : [];
}

export async function addGear(g: Omit<Gear, 'id' | 'retired'>): Promise<Gear> {
  const gear: Gear = { ...g, id: `${Date.now()}`, retired: false };
  const all = await listGear();
  await AsyncStorage.setItem(KEY, JSON.stringify([...all, gear]));
  return gear;
}

export async function updateGear(id: string, patch: Partial<Gear>): Promise<void> {
  const all = await listGear();
  await AsyncStorage.setItem(KEY, JSON.stringify(all.map((g) => (g.id === id ? { ...g, ...patch } : g))));
}

export async function removeGear(id: string): Promise<void> {
  const all = await listGear();
  await AsyncStorage.setItem(KEY, JSON.stringify(all.filter((g) => g.id !== id)));
}
