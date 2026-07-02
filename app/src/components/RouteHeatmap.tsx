import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Svg, { Polyline } from 'react-native-svg';
import { RoutePoint } from '../types';

/**
 * Overlays many routes on one normalized canvas (feature 14). Overlapping paths drawn
 * semi-transparently create a heatmap effect — frequently travelled corridors glow
 * brighter. Self-contained (no map tiles / API key).
 */
export function RouteHeatmap({ routes, size = 320, height = 220 }: { routes: RoutePoint[][]; size?: number; height?: number }) {
  const all = routes.flat();
  if (all.length < 2) {
    return (
      <View style={[styles.empty, { width: size, height }]}>
        <Text style={styles.emptyText}>No routes yet</Text>
      </View>
    );
  }
  const lats = all.map((p) => p.lat);
  const lons = all.map((p) => p.lon);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);
  const minLon = Math.min(...lons);
  const maxLon = Math.max(...lons);
  const pad = 12;
  const latMid = ((minLat + maxLat) / 2) * (Math.PI / 180);
  const spanLat = Math.max(1e-6, maxLat - minLat);
  const spanLon = Math.max(1e-6, (maxLon - minLon) * Math.cos(latMid));

  const project = (p: RoutePoint) => {
    const x = pad + ((p.lon - minLon) * Math.cos(latMid)) / spanLon * (size - 2 * pad);
    const y = pad + (1 - (p.lat - minLat) / spanLat) * (height - 2 * pad);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  };

  return (
    <Svg width={size} height={height} style={styles.svg}>
      {routes.map((r, i) =>
        r.length > 1 ? (
          <Polyline
            key={i}
            points={r.map(project).join(' ')}
            fill="none"
            stroke="#5db4ff"
            strokeOpacity={0.35}
            strokeWidth={3}
            strokeLinejoin="round"
          />
        ) : null
      )}
    </Svg>
  );
}

const styles = StyleSheet.create({
  svg: { backgroundColor: '#0b0f1a', borderRadius: 14 },
  empty: { backgroundColor: '#0b0f1a', borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  emptyText: { color: '#5b6577' },
});
