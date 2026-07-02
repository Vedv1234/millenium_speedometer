import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { SceneAssessment } from '../vision/scene/sceneAssess';

/**
 * Scene / road-condition chip (round 85). Shows weather · time-of-day · surface with an icon, the
 * condition-aware recommended speed, and a low-grip/visibility warning tint. Purely presentational;
 * fed by useSceneUnderstanding.
 */
const WEATHER_ICON: Record<string, string> = { clear: '☀️', rain: '🌧️', fog: '🌫️', snow: '❄️' };
const TOD_ICON: Record<string, string> = { day: '🌞', dusk: '🌆', night: '🌙' };

export function SceneBadge({ scene, units }: { scene: SceneAssessment; units: 'kmh' | 'mph' }) {
  const caution = scene.advice.speedFactor < 0.95 || scene.glare;
  const color = scene.advice.speedFactor < 0.8 ? '#ff5a5a' : caution ? '#f7c948' : '#37e6a0';
  const rec = scene.advice.recommendedSpeedKmh;
  const recDisp = rec != null ? `${units === 'mph' ? Math.round(rec / 1.609) : rec} ${units === 'mph' ? 'mph' : 'km/h'}` : null;
  return (
    <View style={[styles.chip, { borderColor: color }]} pointerEvents="none">
      <Text style={styles.icon}>{WEATHER_ICON[scene.weather] ?? '🌥️'}{TOD_ICON[scene.timeOfDay] ?? ''}</Text>
      <Text style={styles.txt}>{scene.weather}/{scene.roadSurface}</Text>
      {recDisp && <Text style={[styles.rec, { color }]}>≤{recDisp}</Text>}
      {scene.glare && <Text style={styles.warn}>glare</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3, backgroundColor: 'rgba(8,16,28,0.7)' },
  icon: { fontSize: 13 },
  txt: { color: '#cdd6e4', fontSize: 11, fontWeight: '700' },
  rec: { fontSize: 12, fontWeight: '800' },
  warn: { color: '#f7c948', fontSize: 10, fontWeight: '700' },
});
