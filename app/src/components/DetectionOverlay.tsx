import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Track } from '../vision/tracker';
import { signName } from '../vision/signLabels';

/**
 * Draws tracked sign bounding boxes over the camera preview (round 80). Each confirmed
 * track is a labeled rectangle positioned by its normalized box scaled to the preview size.
 * Purely presentational — fed by useRoadSignDetection's `tracks`.
 */
export function DetectionOverlay({ tracks, width, height }: { tracks: Track[]; width: number; height: number }) {
  return (
    <View style={[StyleSheet.absoluteFill, { width, height }]} pointerEvents="none">
      {tracks.map((t) => {
        const left = t.box.x1 * width;
        const top = t.box.y1 * height;
        const w = (t.box.x2 - t.box.x1) * width;
        const h = (t.box.y2 - t.box.y1) * height;
        return (
          <View key={t.id} style={[styles.box, { left, top, width: w, height: h }]}>
            <Text style={styles.label}>
              #{t.id} {signName(t.classIndex)} {(t.score * 100).toFixed(0)}%
            </Text>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { position: 'absolute', borderWidth: 2, borderColor: '#37e6a0', borderRadius: 4 },
  label: { position: 'absolute', top: -16, left: 0, color: '#06281c', backgroundColor: '#37e6a0', fontSize: 10, fontWeight: '800', paddingHorizontal: 3 },
});
