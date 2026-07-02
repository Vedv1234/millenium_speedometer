import { sunTimes, isDaylight, daylightRemainingMin, daylightLengthMin, goldenHourWindows, enoughDaylightFor, formatHm } from '../src/sun/times';

// London-ish, near summer solstice (long day).
const LAT = 51.5, LON = -0.12;
const summerNoon = new Date('2026-06-21T12:00:00Z').getTime();
const summerMidnight = new Date('2026-06-21T01:00:00Z').getTime();

describe('sun times', () => {
  it('finds a sunrise before a sunset, with a long summer day', () => {
    const st = sunTimes(LAT, LON, summerNoon);
    expect(st.sunriseMs).not.toBeNull();
    expect(st.sunsetMs).not.toBeNull();
    expect(st.sunriseMs!).toBeLessThan(st.sunsetMs!);
    const len = daylightLengthMin(st);
    expect(len).toBeGreaterThan(900); // > 15h near solstice in London
    expect(len).toBeLessThan(1080);
  });
  it('isDaylight true at local noon, false around 1am', () => {
    expect(isDaylight(LAT, LON, summerNoon)).toBe(true);
    expect(isDaylight(LAT, LON, summerMidnight)).toBe(false);
  });
});

describe('daylight remaining & planning', () => {
  it('remaining decreases toward sunset and is 0 after dark', () => {
    const st = sunTimes(LAT, LON, summerNoon);
    const beforeSunset = st.sunsetMs! - 30 * 60000;
    expect(daylightRemainingMin(LAT, LON, beforeSunset)).toBeGreaterThan(25);
    expect(daylightRemainingMin(LAT, LON, beforeSunset)).toBeLessThanOrEqual(31);
    expect(daylightRemainingMin(LAT, LON, st.sunsetMs! + 60000)).toBe(0);
  });
  it('enoughDaylightFor compares against the session length', () => {
    const st = sunTimes(LAT, LON, summerNoon);
    const t = st.sunsetMs! - 20 * 60000; // 20 min of light left
    expect(enoughDaylightFor(LAT, LON, 10, t)).toBe(true);
    expect(enoughDaylightFor(LAT, LON, 60, t)).toBe(false);
  });
});

describe('golden hour & formatting', () => {
  it('golden-hour windows bracket sunrise/sunset', () => {
    const st = sunTimes(LAT, LON, summerNoon);
    const gh = goldenHourWindows(st);
    expect(gh.morning!.startMs).toBe(st.sunriseMs);
    expect(gh.evening!.endMs).toBe(st.sunsetMs);
    expect(gh.evening!.endMs - gh.evening!.startMs).toBe(3600000);
  });
  it('formatHm', () => {
    expect(formatHm(135)).toBe('2h 15m');
    expect(formatHm(45)).toBe('45m');
  });
});
