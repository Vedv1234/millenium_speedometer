import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Trip } from '../types';

/**
 * TCX (Garmin Training Center) export (feature 11). Widely accepted by training platforms;
 * carries time, position, altitude, and distance per trackpoint. Pure builder + share wrapper.
 */
export function tripToTcx(trip: Trip): string {
  let cum = 0;
  let prev = trip.route[0];
  const tps = trip.route
    .map((p) => {
      cum += dist(prev, p);
      prev = p;
      const ele = p.alt != null ? `<AltitudeMeters>${p.alt.toFixed(1)}</AltitudeMeters>` : '';
      return `        <Trackpoint>
          <Time>${new Date(p.t).toISOString()}</Time>
          <Position><LatitudeDegrees>${p.lat.toFixed(6)}</LatitudeDegrees><LongitudeDegrees>${p.lon.toFixed(6)}</LongitudeDegrees></Position>
          ${ele}<DistanceMeters>${cum.toFixed(1)}</DistanceMeters>
        </Trackpoint>`;
    })
    .join('\n');

  const sport = trip.mode === 'run' || trip.mode === 'walk' ? 'Running' : trip.mode === 'bike' ? 'Biking' : 'Other';
  return `<?xml version="1.0" encoding="UTF-8"?>
<TrainingCenterDatabase xmlns="http://www.garmin.com/xmlschemas/TrainingCenterDatabase/v2">
  <Activities>
    <Activity Sport="${sport}">
      <Id>${trip.startedUtc}</Id>
      <Lap StartTime="${trip.startedUtc}">
        <TotalTimeSeconds>${(trip.durationMs / 1000).toFixed(0)}</TotalTimeSeconds>
        <DistanceMeters>${trip.distanceM.toFixed(1)}</DistanceMeters>
        <MaximumSpeed>${trip.maxSpeedMps.toFixed(2)}</MaximumSpeed>
        <Track>
${tps}
        </Track>
      </Lap>
    </Activity>
  </Activities>
</TrainingCenterDatabase>`;
}

function dist(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const R = 6371000;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLon = ((b.lon - a.lon) * Math.PI) / 180;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

export async function exportTripTcx(trip: Trip): Promise<void> {
  const uri = `${FileSystem.cacheDirectory}trip-${trip.startedUtc.replace(/[:.]/g, '-')}.tcx`;
  await FileSystem.writeAsStringAsync(uri, tripToTcx(trip));
  if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(uri, { mimeType: 'application/vnd.garmin.tcx+xml' });
}
