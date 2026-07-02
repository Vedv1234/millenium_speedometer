import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, Pressable, AppState } from 'react-native';
import { LockScreen } from './screens/LockScreen';
import { scheduleDailyReminder } from './notify/reminders';
import { enforceTripRetention } from './storage/trips';
import { flushPendingUploads } from './storage/pendingUploads';
import { reuploadTripById } from './firebase/trips';
import { isFirebaseConfigured } from './firebase/config';
import { scheduleWeeklyRecap } from './notify/weeklyReminder';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { SpeedometerScreen } from './screens/SpeedometerScreen';
import { DriveScreen } from './screens/DriveScreen';
import { RecordScreen } from './screens/RecordScreen';
import { TripsScreen } from './screens/TripsScreen';
import { StatsScreen } from './screens/StatsScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { OnboardingScreen } from './screens/OnboardingScreen';
import { SettingsProvider, useSettings } from './state/settings';
import { usePalette } from './state/theme';
import { isOnboarded } from './state/onboarding';
import { t } from './i18n/strings';
import { tap } from './utils/haptics';

type Tab = 'speed' | 'drive' | 'trips' | 'stats' | 'record' | 'settings';

const TABS: { key: Tab; i18n: string }[] = [
  { key: 'speed', i18n: 'tab.speed' },
  { key: 'drive', i18n: 'tab.drive' },
  { key: 'trips', i18n: 'tab.trips' },
  { key: 'stats', i18n: 'tab.stats' },
  { key: 'record', i18n: 'tab.collect' },
  { key: 'settings', i18n: 'tab.settings' },
];

export default function App() {
  return (
    <SettingsProvider>
      <SafeAreaProvider>
        <Root />
      </SafeAreaProvider>
    </SettingsProvider>
  );
}

function Root() {
  const { settings } = useSettings();
  const palette = usePalette();
  const [tab, setTab] = useState<Tab>('speed');
  const [onboarded, setOnboardedState] = useState<boolean | null>(null);
  const lockActive = settings.appLockEnabled && !!settings.pinHash;
  const [unlocked, setUnlocked] = useState(false);
  const bg = palette.bg;

  useEffect(() => {
    isOnboarded().then(setOnboardedState);
  }, []);

  // Enforce the trip-retention policy on launch (feature 9): prune old/excess trips per settings.
  useEffect(() => {
    enforceTripRetention(settings.retentionMaxAgeDays, settings.retentionMaxCount).catch(() => {});
  }, [settings.retentionMaxAgeDays, settings.retentionMaxCount]);

  // Retry any trips that failed to cloud-sync earlier (instead of silently losing them).
  useEffect(() => {
    if (isFirebaseConfigured && settings.cloudSync) flushPendingUploads(reuploadTripById).catch(() => {});
  }, [settings.cloudSync]);

  // Keep the daily reminder in sync with settings on launch/changes (feature 16).
  useEffect(() => {
    if (settings.dailyReminderEnabled) {
      scheduleDailyReminder(settings.dailyReminderHour).catch(() => {});
    }
  }, [settings.dailyReminderEnabled, settings.dailyReminderHour]);

  // Keep the weekly recap notification in sync (feature 14).
  useEffect(() => {
    if (settings.weeklyRecapEnabled) {
      scheduleWeeklyRecap(settings.weeklyRecapDay, settings.weeklyRecapHour).catch(() => {});
    }
  }, [settings.weeklyRecapEnabled, settings.weeklyRecapDay, settings.weeklyRecapHour]);

  // Re-lock whenever the app goes to the background (feature 16).
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'background' && lockActive) setUnlocked(false);
    });
    return () => sub.remove();
  }, [lockActive]);

  if (onboarded === null) return <View style={[styles.root, { backgroundColor: bg }]} />;
  if (lockActive && !unlocked) {
    return (
      <>
        <StatusBar style="light" />
        <SafeAreaView style={[styles.root, { backgroundColor: bg }]}>
          <LockScreen pinHash={settings.pinHash} accent={settings.accent} locale={settings.locale} onUnlock={() => setUnlocked(true)} />
        </SafeAreaView>
      </>
    );
  }
  if (!onboarded) {
    return (
      <>
        <StatusBar style="light" />
        <SafeAreaView style={[styles.root, { backgroundColor: bg }]}>
          <OnboardingScreen onDone={() => setOnboardedState(true)} />
        </SafeAreaView>
      </>
    );
  }

  return (
    <>
      <StatusBar style="light" />
      <SafeAreaView style={[styles.root, { backgroundColor: bg }]}>
        <View style={styles.body}>
          {tab === 'speed' && <SpeedometerScreen />}
          {tab === 'drive' && <DriveScreen />}
          {tab === 'trips' && <TripsScreen />}
          {tab === 'stats' && <StatsScreen />}
          {tab === 'record' && <RecordScreen />}
          {tab === 'settings' && <SettingsScreen />}
        </View>
        <View style={[styles.tabs, { borderTopColor: palette.border }]}>
          {TABS.map((tb) => (
            <Pressable
              key={tb.key}
              onPress={() => {
                tap();
                setTab(tb.key);
              }}
              accessibilityRole="tab"
              accessibilityState={{ selected: tab === tb.key }}
              accessibilityLabel={t(settings.locale, tb.i18n)}
              style={[styles.tab, tab === tb.key && styles.tabActive]}
            >
              <Text style={[styles.tabText, tab === tb.key && styles.tabTextActive]}>{t(settings.locale, tb.i18n)}</Text>
            </Pressable>
          ))}
        </View>
      </SafeAreaView>
    </>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#06080f' },
  body: { flex: 1 },
  tabs: { flexDirection: 'row', borderTopWidth: 1, borderTopColor: '#1b2233' },
  tab: { flex: 1, paddingVertical: 14, alignItems: 'center' },
  tabActive: { borderTopWidth: 2, borderTopColor: '#5db4ff' },
  tabText: { color: '#5b6577', fontWeight: '600', fontSize: 13 },
  tabTextActive: { color: '#fff' },
});
