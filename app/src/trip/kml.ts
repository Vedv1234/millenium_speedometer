import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Trip } from '../types';

/**
 * KML export (feature 12) for Google Earth / Maps. Renders the route as a LineString of
 * lon,lat,alt coordinates. Pure builder + share wrapper.
 */
export function tripToKml(trip: Trip): string {
  const coords = trip.route.map((p) => `${p.lon.toFixed(6)},${p.lat.toFixed(6)},${p.alt ?? 0}`).join(' ');
  return `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
  <Document>
    <name>${trip.name ?? 'Trip'} ${trip.startedUtc}</name>
    <Placemark>
      <name>${trip.mode}</name>
      <LineString>
        <tessellate>1</tessellate>
        <coordinates>${coords}</coordinates>
      </LineString>
    </Placemark>
  </Document>
</kml>`;
}

export async function exportTripKml(trip: Trip): Promise<void> {
  const uri = `${FileSystem.cacheDirectory}trip-${trip.startedUtc.replace(/[:.]/g, '-')}.kml`;
  await FileSystem.writeAsStringAsync(uri, tripToKml(trip));
  if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(uri, { mimeType: 'application/vnd.google-earth.kml+xml' });
}
