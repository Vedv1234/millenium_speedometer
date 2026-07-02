import AsyncStorage from '@react-native-async-storage/async-storage';
import { RoutePoint } from '../types';

/**
 * Saved courses to follow (round 63). A course is a route polyline (from a past trip or
 * imported GPX); the speedometer can track progress + off-course against the active one.
 */
export interface SavedCourse {
  id: string;
  name: string;
  route: RoutePoint[];
  lengthM: number;
}

const KEY = 'courses:v1';

export async function listCourses(): Promise<SavedCourse[]> {
  const raw = await AsyncStorage.getItem(KEY);
  return raw ? (JSON.parse(raw) as SavedCourse[]) : [];
}

export async function addCourse(name: string, route: RoutePoint[], lengthM: number): Promise<SavedCourse> {
  const c: SavedCourse = { id: `${Date.now()}`, name: name.trim() || 'Course', route, lengthM: Math.round(lengthM) };
  const all = await listCourses();
  await AsyncStorage.setItem(KEY, JSON.stringify([...all, c]));
  return c;
}

export async function removeCourse(id: string): Promise<void> {
  const all = await listCourses();
  await AsyncStorage.setItem(KEY, JSON.stringify(all.filter((c) => c.id !== id)));
}
