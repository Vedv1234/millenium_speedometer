import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { FrameSource } from '../vision/frameSource';

/**
 * Camera preview surface (integration round). This is the documented seam for the road-facing
 * camera. The ADAS pipeline consumes RGB frames from a `FrameSource`; a native frame provider
 * (react-native-vision-camera frame processor, or expo-gl readback) pushes frames into it. Until
 * one is attached this renders a dark placeholder + status, and every overlay simply shows nothing
 * — the rest of the app is unaffected. Once a provider pushes frames, the overlays come alive with
 * no other code change (same "configure later, it just works" model as Firebase).
 */
export function CameraPreview({ frameSource, children }: { frameSource: FrameSource; children?: React.ReactNode }) {
  const live = frameSource.hasProducer;
  return (
    <View style={styles.surface}>
      {!live && (
        <View style={styles.placeholder} pointerEvents="none">
          <Text style={styles.emoji}>📷</Text>
          <Text style={styles.title}>Camera not attached</Text>
          <Text style={styles.note}>
            ADAS overlays activate when a camera frame provider is wired (see README). The driving-
            risk fusion still runs on GPS/IMU signals.
          </Text>
        </View>
      )}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  surface: { flex: 1, backgroundColor: '#05080e', borderRadius: 14, overflow: 'hidden' },
  placeholder: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center', padding: 24 },
  emoji: { fontSize: 40, marginBottom: 8, opacity: 0.6 },
  title: { color: '#9fb0c4', fontSize: 16, fontWeight: '800' },
  note: { color: '#5b6577', fontSize: 12, textAlign: 'center', marginTop: 6, lineHeight: 17 },
});
