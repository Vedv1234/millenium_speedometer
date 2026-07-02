import { Trip } from '../types';

/**
 * Pure GPX 1.1 builders (features 1–3). No native deps so they're unit-testable; the
 * share wrappers live in gpx.ts.
 */
function trkseg(trip: Trip): string {
  return trip.route
    .map((p) => {
      const ele = p.alt != null ? `\n        <ele>${p.alt.toFixed(1)}</ele>` : '';
      return `      <trkpt lat="${p.lat.toFixed(6)}" lon="${p.lon.toFixed(6)}">${ele}
        <time>${new Date(p.t).toISOString()}</time>
        <extensions><speed>${p.speedMps.toFixed(2)}</speed></extensions>
      </trkpt>`;
    })
    .join('\n');
}

/** Marked waypoints as standard GPX <wpt> elements (round 43 waypoints). */
function wptElements(trip: Trip): string {
  if (!trip.waypoints || trip.waypoints.length === 0) return '';
  return (
    trip.waypoints
      .map(
        (w) =>
          `  <wpt lat="${w.lat.toFixed(6)}" lon="${w.lon.toFixed(6)}">
    <time>${new Date(w.t).toISOString()}</time>
    <name>${escapeXml(w.note ? `${w.kind}: ${w.note}` : w.kind)}</name>
    <sym>${escapeXml(w.kind)}</sym>
  </wpt>`
      )
      .join('\n') + '\n'
  );
}

function escapeXml(s: string): string {
  return s.replace(/[<>&'"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' }[c] as string));
}

export function tripToGpx(trip: Trip): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="Millenium Speedometer" xmlns="http://www.topografix.com/GPX/1/1">
  <metadata><time>${trip.startedUtc}</time></metadata>
${wptElements(trip)}  <trk>
    <name>${escapeXml(trip.name || `Trip ${trip.startedUtc}`)}</name>
    <type>${trip.mode}</type>
    <trkseg>
${trkseg(trip)}
    </trkseg>
  </trk>
</gpx>`;
}

/** Combine several trips into one GPX with a track each (feature 3). */
export function multiTripGpx(trips: Trip[]): string {
  const tracks = trips
    .filter((t) => t.route.length > 0)
    .map(
      (trip) => `  <trk>
    <name>${escapeXml(trip.name || `Trip ${trip.startedUtc}`)}</name>
    <type>${trip.mode}</type>
    <trkseg>
${trkseg(trip)}
    </trkseg>
  </trk>`
    )
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="Millenium Speedometer" xmlns="http://www.topografix.com/GPX/1/1">
${tracks}
</gpx>`;
}
