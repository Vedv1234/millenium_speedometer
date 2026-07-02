import { matchesAllTerms } from '../utils/textMatch';

/**
 * Stats card search matching (features 1, 2). Pure + testable.
 * Thin wrapper over the shared text matcher so Stats and Settings stay consistent.
 */
export function cardMatchesQuery(title: string, query: string): boolean {
  return matchesAllTerms(title, query);
}

export function filterCardTitles(titles: string[], query: string): string[] {
  return titles.filter((t) => cardMatchesQuery(t, query));
}
