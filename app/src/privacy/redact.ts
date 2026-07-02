import { Trip } from '../types';

/**
 * Privacy redaction for sharing (features 6, 7). Pure + testable — never mutates input.
 */

/** Strip all GPS coordinates (and altitude) while keeping timing/speed for analysis. */
export function redactCoordinates(trip: Trip): Trip {
  return {
    ...trip,
    route: trip.route.map((p) => ({ ...p, lat: 0, lon: 0, alt: null })),
  };
}

/** Remove personal text/photo fields (name, note, photo, tags) for anonymous sharing. */
export function stripPersonalFields(trip: Trip): Trip {
  const { name, note, photoUri, tags, ...rest } = trip as Trip & { photoUri?: string };
  return rest as Trip;
}
