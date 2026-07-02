/**
 * Pure collapse-set logic (feature 1). Kept separate from the provider so it can be
 * unit-tested without React/AsyncStorage.
 */
export function toggleKey(set: string[], key: string): string[] {
  return set.includes(key) ? set.filter((k) => k !== key) : [...set, key];
}

export function isCollapsed(set: string[], key: string): boolean {
  return set.includes(key);
}
