/**
 * Shared case-insensitive multi-word "AND" matcher used by Stats and Settings search
 * (feature 1). Pure + testable.
 */
export function matchesAllTerms(text: string, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const t = text.toLowerCase();
  return q.split(/\s+/).every((term) => t.includes(term));
}
