import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Trip } from '../types';
import { tripToGpx, multiTripGpx } from './gpxBuild';

/**
 * GPX export wrappers. The pure builders (incl. waypoint <wpt> support and multi-trip
 * export) live in gpxBuild.ts; here we write the file and open the share sheet.
 */
export { tripToGpx, multiTripGpx };

export async function exportTripGpx(trip: Trip): Promise<void> {
  const xml = tripToGpx(trip);
  const safe = trip.startedUtc.replace(/[:.]/g, '-');
  const uri = `${FileSystem.cacheDirectory}trip-${safe}.gpx`;
  await FileSystem.writeAsStringAsync(uri, xml);
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(uri, { mimeType: 'application/gpx+xml', dialogTitle: 'Export trip GPX' });
  }
}

/** Export several trips as a single multi-track GPX file (feature 11). */
export async function exportAllTripsGpx(trips: Trip[]): Promise<void> {
  const xml = multiTripGpx(trips);
  const uri = `${FileSystem.cacheDirectory}trips-all.gpx`;
  await FileSystem.writeAsStringAsync(uri, xml);
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(uri, { mimeType: 'application/gpx+xml', dialogTitle: 'Export all trips (GPX)' });
  }
}
