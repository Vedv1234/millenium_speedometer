import React, { useState } from 'react';
import { View, Text, StyleSheet, Pressable, ActivityIndicator } from 'react-native';
import * as Location from 'expo-location';
import { setOnboarded } from '../state/onboarding';
import { useSettings } from '../state/settings';
import { tap } from '../utils/haptics';
import { t } from '../i18n/strings';

/**
 * First-run onboarding + permission priming (feature 1). Explains why location and motion
 * access are needed before the OS prompt, then requests foreground location and lets the
 * user choose units. Runs once; gated by the onboarding flag. Localized via the i18n catalog.
 */
const STEPS = [
  { icon: '📡', titleKey: 'onboard.gps.title', bodyKey: 'onboard.gps.body' },
  { icon: '🧠', titleKey: 'onboard.ml.title', bodyKey: 'onboard.ml.body' },
  { icon: '🛰️', titleKey: 'onboard.loc.title', bodyKey: 'onboard.loc.body' },
];

export function OnboardingScreen({ onDone }: { onDone: () => void }) {
  const { settings, update } = useSettings();
  const [step, setStep] = useState(0);
  const [requesting, setRequesting] = useState(false);

  const next = async () => {
    tap();
    if (step < STEPS.length - 1) {
      setStep(step + 1);
      return;
    }
    setRequesting(true);
    await Location.requestForegroundPermissionsAsync().catch(() => {});
    await setOnboarded();
    setRequesting(false);
    onDone();
  };

  const s = STEPS[step];
  return (
    <View style={styles.container}>
      <Text style={styles.icon}>{s.icon}</Text>
      <Text style={styles.title}>{t(settings.locale, s.titleKey)}</Text>
      <Text style={styles.body}>{t(settings.locale, s.bodyKey)}</Text>

      {step === STEPS.length - 1 && (
        <View style={styles.units}>
          {(['kmh', 'mph'] as const).map((u) => (
            <Pressable key={u} onPress={() => update({ units: u })} style={[styles.unitBtn, settings.units === u && styles.unitOn]}>
              <Text style={[styles.unitText, settings.units === u && styles.unitTextOn]}>{u === 'kmh' ? 'km/h' : 'mph'}</Text>
            </Pressable>
          ))}
        </View>
      )}

      <View style={styles.dots}>
        {STEPS.map((_, i) => (
          <View key={i} style={[styles.dot, i === step && styles.dotOn]} />
        ))}
      </View>

      <Pressable onPress={next} style={styles.cta} disabled={requesting}>
        {requesting ? <ActivityIndicator color="#06080f" /> : <Text style={styles.ctaText}>{step < STEPS.length - 1 ? t(settings.locale, 'onboard.next') : t(settings.locale, 'onboard.start')}</Text>}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 16, backgroundColor: '#06080f' },
  icon: { fontSize: 64 },
  title: { color: '#fff', fontSize: 28, fontWeight: '800', textAlign: 'center' },
  body: { color: '#9aa5b8', fontSize: 16, textAlign: 'center', lineHeight: 23 },
  units: { flexDirection: 'row', gap: 12, marginTop: 8 },
  unitBtn: { borderWidth: 1, borderColor: '#2a3346', borderRadius: 12, paddingHorizontal: 24, paddingVertical: 12 },
  unitOn: { backgroundColor: '#5db4ff', borderColor: '#5db4ff' },
  unitText: { color: '#9aa5b8', fontWeight: '700' },
  unitTextOn: { color: '#06080f' },
  dots: { flexDirection: 'row', gap: 8, marginTop: 16 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#2a3346' },
  dotOn: { backgroundColor: '#5db4ff', width: 20 },
  cta: { backgroundColor: '#37e6a0', borderRadius: 14, paddingVertical: 16, paddingHorizontal: 48, marginTop: 8 },
  ctaText: { color: '#06080f', fontSize: 16, fontWeight: '800' },
});
