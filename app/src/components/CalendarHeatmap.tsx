import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import type { TripSummary } from '../storage/trips';

/**
 * GitHub-style activity heatmap (feature 14): last `weeks` weeks as a grid of day cells,
 * shaded by total distance that day. Self-contained; no chart library.
 */
export function CalendarHeatmap({ trips, weeks = 12, accent = '#5db4ff' }: { trips: TripSummary[]; weeks?: number; accent?: string }) {
  const perDay = new Map<string, number>();
  for (const t of trips) {
    const d = new Date(t.startedUtc);
    perDay.set(`${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`, (perDay.get(`${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`) ?? 0) + t.distanceM);
  }
  const max = Math.max(1, ...perDay.values());

  // Build columns (weeks), each with 7 day cells, ending today.
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const start = new Date(today);
  start.setDate(start.getDate() - (weeks * 7 - 1));

  const cols: { key: string; intensity: number }[][] = [];
  let cursor = new Date(start);
  for (let w = 0; w < weeks; w++) {
    const col: { key: string; intensity: number }[] = [];
    for (let d = 0; d < 7; d++) {
      const key = `${cursor.getFullYear()}-${cursor.getMonth()}-${cursor.getDate()}`;
      const dist = perDay.get(key) ?? 0;
      col.push({ key, intensity: dist > 0 ? 0.25 + 0.75 * (dist / max) : 0 });
      cursor.setDate(cursor.getDate() + 1);
    }
    cols.push(col);
  }

  return (
    <View>
      <View style={styles.grid}>
        {cols.map((col, ci) => (
          <View key={ci} style={styles.col}>
            {col.map((cell) => (
              <View
                key={cell.key}
                style={[styles.cell, { backgroundColor: cell.intensity === 0 ? '#1b2233' : accent, opacity: cell.intensity === 0 ? 1 : cell.intensity }]}
              />
            ))}
          </View>
        ))}
      </View>
      <Text style={styles.caption}>Last {weeks} weeks · darker = farther</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', gap: 3 },
  col: { gap: 3 },
  cell: { width: 11, height: 11, borderRadius: 2 },
  caption: { color: '#5b6577', fontSize: 11, marginTop: 6 },
});
