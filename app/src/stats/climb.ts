/**
 * Cycling-style climb categorization (feature 9). Classifies a climb by its "difficulty
 * score" = gain(m) × average grade(%), the standard heuristic. Pure + testable.
 */
export type ClimbCategory = 'none' | '4' | '3' | '2' | '1' | 'HC';

export function classifyClimb(gainM: number, lengthM: number): ClimbCategory {
  if (lengthM < 100 || gainM < 20) return 'none';
  const gradePct = (gainM / lengthM) * 100;
  const score = lengthM * gradePct; // standard cycling climb-difficulty product (length × grade)
  if (score >= 80000) return 'HC'; // hors catégorie
  if (score >= 64000) return '1';
  if (score >= 32000) return '2';
  if (score >= 16000) return '3';
  if (score >= 8000) return '4';
  return 'none';
}

export function climbLabel(cat: ClimbCategory): string {
  return cat === 'none' ? 'No major climb' : cat === 'HC' ? 'Hors catégorie' : `Category ${cat}`;
}
