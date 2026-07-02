/**
 * Distance-based leveling / XP system (features 9, 10). Pure + testable.
 * Thresholds grow super-linearly so each level takes a bit more than the last.
 */
export interface Level {
  level: number;
  title: string;
}

const TITLES = [
  'Rookie', 'Wanderer', 'Commuter', 'Explorer', 'Pacer', 'Voyager',
  'Trailblazer', 'Roadster', 'Endurance', 'Centurion', 'Globetrotter', 'Legend',
];

/** Cumulative km required to reach a given level (1-indexed). */
function thresholdKm(level: number): number {
  // level 1 = 0 km, then 50 * level^1.6
  if (level <= 1) return 0;
  return Math.round(50 * Math.pow(level - 1, 1.6));
}

export function levelFromDistance(totalM: number): Level {
  const km = totalM / 1000;
  let level = 1;
  while (thresholdKm(level + 1) <= km) level++;
  const title = TITLES[Math.min(TITLES.length - 1, level - 1)];
  return { level, title };
}

export interface LevelProgress {
  level: number;
  title: string;
  currentKm: number;
  levelStartKm: number;
  nextLevelKm: number;
  fraction: number; // 0..1 toward next level
}

export function levelProgress(totalM: number): LevelProgress {
  const km = totalM / 1000;
  const { level, title } = levelFromDistance(totalM);
  const start = thresholdKm(level);
  const next = thresholdKm(level + 1);
  const fraction = next > start ? Math.max(0, Math.min(1, (km - start) / (next - start))) : 1;
  return {
    level,
    title,
    currentKm: +km.toFixed(1),
    levelStartKm: start,
    nextLevelKm: next,
    fraction: +fraction.toFixed(3),
  };
}
