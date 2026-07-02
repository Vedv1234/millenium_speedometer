import React from 'react';
import { View, StyleSheet, Text } from 'react-native';
import Svg, { Polyline, Circle, Line } from 'react-native-svg';
import { RoutePoint } from '../types';
import { haversineM } from '../trip/geo';

/** Green→red color for a speed fraction (0..1) of the route's max — for speed-colored routes. */
function speedColor(frac: number): string {
  const hue = (1 - Math.max(0, Math.min(1, frac))) * 120; // 120=green, 0=red
  return `hsl(${hue}, 80%, 55%)`;
}

/**
 * Renders a recorded route as a normalized SVG polyline (feature 2). Self-contained —
 * no map tiles / API key needed, so it stays free-tier friendly. Speed is encoded as
 * point colour at the start (green) and end (red) markers.
 */
export function RouteMiniMap({
  route,
  size = 320,
  height = 200,
  highlightIndex,
  colorBySpeed = false,
  kmMarkers = false,
}: {
  route: RoutePoint[];
  size?: number;
  height?: number;
  highlightIndex?: number; // draws a moving marker for trip replay (feature 7)
  colorBySpeed?: boolean; // colour segments by speed (feature 13)
  kmMarkers?: boolean; // dots at each km (round 13)
}) {
  if (route.length < 2) {
    return (
      <View style={[styles.empty, { width: size, height }]}>
        <Text style={styles.emptyText}>No route data</Text>
      </View>
    );
  }

  const lats = route.map((p) => p.lat);
  const lons = route.map((p) => p.lon);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);
  const minLon = Math.min(...lons);
  const maxLon = Math.max(...lons);
  const pad = 12;
  // Keep aspect ratio roughly correct: longitude degrees shrink with latitude.
  const latMid = ((minLat + maxLat) / 2) * (Math.PI / 180);
  const spanLat = Math.max(1e-6, maxLat - minLat);
  const spanLon = Math.max(1e-6, (maxLon - minLon) * Math.cos(latMid));

  const project = (p: RoutePoint) => {
    const x = pad + ((p.lon - minLon) * Math.cos(latMid)) / spanLon * (size - 2 * pad);
    const y = pad + (1 - (p.lat - minLat) / spanLat) * (height - 2 * pad);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  };

  const pts = route.map(project).join(' ');
  const startXY = project(route[0]).split(',').map(Number);
  const endXY = project(route[route.length - 1]).split(',').map(Number);
  const hi =
    highlightIndex != null && highlightIndex >= 0 && highlightIndex < route.length
      ? project(route[highlightIndex]).split(',').map(Number)
      : null;

  const maxSpeed = Math.max(0.1, ...route.map((p) => p.speedMps));

  // Compute km-marker positions along the route (round 13).
  const kmDots: number[][] = [];
  if (kmMarkers) {
    let cum = 0;
    let nextKm = 1000;
    for (let i = 1; i < route.length; i++) {
      cum += haversineM(route[i - 1].lat, route[i - 1].lon, route[i].lat, route[i].lon);
      while (cum >= nextKm) {
        kmDots.push(project(route[i]).split(',').map(Number));
        nextKm += 1000;
      }
    }
  }

  return (
    <Svg width={size} height={height} style={styles.svg}>
      {colorBySpeed ? (
        route.slice(1).map((p, i) => {
          const a = project(route[i]).split(',').map(Number);
          const b = project(p).split(',').map(Number);
          return <Line key={i} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={speedColor(p.speedMps / maxSpeed)} strokeWidth={3} strokeLinecap="round" />;
        })
      ) : (
        <Polyline points={pts} fill="none" stroke="#5db4ff" strokeWidth={3} strokeLinejoin="round" strokeLinecap="round" />
      )}
      {kmDots.map((d, i) => (
        <Circle key={`km${i}`} cx={d[0]} cy={d[1]} r={2.5} fill="#9aa5b8" />
      ))}
      <Circle cx={startXY[0]} cy={startXY[1]} r={6} fill="#37e6a0" />
      <Circle cx={endXY[0]} cy={endXY[1]} r={6} fill="#ff6b6b" />
      {hi && <Circle cx={hi[0]} cy={hi[1]} r={8} fill="#fff" stroke="#5db4ff" strokeWidth={3} />}
    </Svg>
  );
}

const styles = StyleSheet.create({
  svg: { backgroundColor: '#0b0f1a', borderRadius: 14 },
  empty: { backgroundColor: '#0b0f1a', borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  emptyText: { color: '#5b6577' },
});
