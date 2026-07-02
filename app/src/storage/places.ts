import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Persistent saved places (home, work, gym…) for destination ETA and commute
 * detection (round 22, features 1, 11, 12). The pure helpers live in places/proximity.
 */
export interface SavedPlace {
  id: string;
  name: string;
  lat: number;
  lon: number;
}

const KEY = 'places:v1';

export async function listPlaces(): Promise<SavedPlace[]> {
  const raw = await AsyncStorage.getItem(KEY);
  return raw ? (JSON.parse(raw) as SavedPlace[]) : [];
}

export async function addPlace(name: string, lat: number, lon: number): Promise<SavedPlace> {
  const place: SavedPlace = { id: `${Date.now()}`, name: name.trim() || 'Place', lat, lon };
  const places = await listPlaces();
  await AsyncStorage.setItem(KEY, JSON.stringify([...places, place]));
  return place;
}

export async function removePlace(id: string): Promise<void> {
  const places = await listPlaces();
  await AsyncStorage.setItem(KEY, JSON.stringify(places.filter((p) => p.id !== id)));
}
