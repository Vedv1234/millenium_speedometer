import AsyncStorage from '@react-native-async-storage/async-storage';
import { Trip } from '../types';
import { RecordBook, emptyRecordBook, tripRecordCandidates, mergeRecords } from '../records/book';
import { buildPrEvents } from '../records/history';
import { appendPrEvents } from './prHistory';

/**
 * Persistent record-book store (round 69). Updated when a trip completes/imports.
 */
const KEY = 'recordBook:v1';

export async function getRecordBook(): Promise<RecordBook> {
  const raw = await AsyncStorage.getItem(KEY);
  return raw ? (JSON.parse(raw) as RecordBook) : emptyRecordBook();
}

/** Merge a trip's candidates into the stored book; returns the keys that set new records. */
export async function updateRecordBookForTrip(trip: Trip): Promise<string[]> {
  if (trip.route.length < 2) return [];
  const book = await getRecordBook();
  const candidates = tripRecordCandidates(trip);
  const { book: next, improved } = mergeRecords(book, candidates, trip.id, trip.startedUtc);
  if (improved.length) {
    await AsyncStorage.setItem(KEY, JSON.stringify(next));
    await appendPrEvents(buildPrEvents(improved, candidates, trip.id, trip.startedUtc));
  }
  return improved;
}
