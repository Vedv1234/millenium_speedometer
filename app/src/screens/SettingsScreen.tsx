import React, { useState } from 'react';
import { View, Text, StyleSheet, Switch, Pressable, ScrollView, Alert, ActivityIndicator, TextInput } from 'react-native';
import * as Location from 'expo-location';
import { useSettings } from '../state/settings';
import { tap } from '../utils/haptics';
import { runCalibration } from '../sensors/calibration';
import { restoreCloudTrips } from '../firebase/trips';
import { isFirebaseConfigured } from '../firebase/config';
import { speak } from '../utils/speech';
import { clearAllTrips, totalDistanceM, listTrips, deleteTrip } from '../storage/trips';
import { hashPin, isValidPin } from '../privacy/pin';
import { partitionByRetention, retentionSummary } from '../data/retention';
import { scheduleDailyReminder, cancelDailyReminder } from '../notify/reminders';
import { scheduleWeeklyRecap, cancelWeeklyRecap } from '../notify/weeklyReminder';
import { weekdayName, weeklyRecapText } from '../notify/weekly';
import { listGear, addGear, updateGear, removeGear, Gear, GearType } from '../storage/gear';
import { listGoals, addGoal, removeGoal } from '../storage/goals';
import { CustomGoal, GoalMetric, GoalPeriod } from '../goals/progress';
import { listPlanned, addPlanned, removePlanned } from '../storage/plannedWorkouts';
import { PlannedWorkout, PlannedType } from '../plan/scheduled';
import { listBodyEntries, addBodyEntry, removeBodyEntry } from '../storage/bodyLog';
import { BodyEntry } from '../body/log';
import { listTemplates, addTemplate, removeTemplate } from '../storage/workoutTemplates';
import { WorkoutTemplate, templateLabel, templateTotals, presetTemplates } from '../workout/templates';
import { listCollections, addCollection, removeCollection, SavedCollection } from '../storage/collections';
import { describeSpec, presetCollections } from '../collections/filter';
import { exportAppData, importAppData } from '../storage/fullBackup';
import { listTrash, restoreFromTrash, purgeFromTrash, emptyTrash } from '../storage/trash';
import { listCourses, removeCourse, addCourse, SavedCourse } from '../storage/courses';
import { reverseCourseRoute } from '../course/reverse';
import { courseLengthM } from '../course/follow';
import { courseRecordedSec } from '../course/ghost';
import { courseElevationGainM, courseMaxGradePct, courseDifficultyScore, courseClimbCategory } from '../course/profile';
import { climbLabel } from '../stats/climb';
import { detectTurns } from '../course/turns';
import { TrashEntry, sortByDeleted, daysUntilPurge, trashSummary } from '../trash/model';
import { listPlaces, addPlace, removePlace, SavedPlace } from '../storage/places';
import { normalizeHex } from '../utils/hexColor';
import { contrastRatio, meetsAA } from '../a11y/contrast';
import { colorBlindAccents, ColorBlindMode } from '../a11y/palettes';
import { vehicleServiceStatus } from '../gear/mileage';
import { OPTIONAL_TILES, TileKey, tileVisible, toggleTile } from '../stats/tilePrefs';
import { listProfiles, addProfile, removeProfile, RecordingProfile } from '../storage/profiles';
import { MODES, TransportMode } from '../types';
import { metresToDisplay } from '../trip/geo';
import { SensorDiagnostics } from '../components/SensorDiagnostics';
import { LOCALES, t } from '../i18n/strings';
import { usePalette } from '../state/theme';
import { SettingsUiProvider, useSettingsUi } from '../state/settingsUi';
import { matchesAllTerms } from '../utils/textMatch';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as DocumentPicker from 'expo-document-picker';
import { ModelsPanel } from '../components/ModelsPanel';
import { flushPendingUploads, pendingUploadCount } from '../storage/pendingUploads';
import { reuploadTripById } from '../firebase/trips';

const ACCENTS = ['#5db4ff', '#37e6a0', '#ffb84d', '#ff6b6b', '#b48dff'];
const LIMITS_KMH = [0, 30, 50, 80, 100, 120];
const GAUGE_MAX = [60, 120, 180, 260];

/** User settings UI (feature 3). All changes persist immediately via the context. */
const VOICE_INTERVALS = [0, 15, 30, 60];
const GOAL_KM = [0, 5, 10, 25, 50];
const PRIVACY_M = [0, 100, 250, 500];
const AUTOSTOP_S = [30, 60, 90, 180];

export function SettingsScreen() {
  return (
    <SettingsUiProvider>
      <SettingsScreenInner />
    </SettingsUiProvider>
  );
}

function SettingsScreenInner() {
  const { settings, update } = useSettings();
  const palette = usePalette();
  const { query, setQuery, collapseAll, expandAll } = useSettingsUi();
  const tr = (key: string) => t(settings.locale, key);
  const [calibrating, setCalibrating] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [pendingCount, setPendingCount] = useState(0);
  const [showDiag, setShowDiag] = useState(false);
  const [odoM, setOdoM] = useState(0);
  const [places, setPlaces] = useState<SavedPlace[]>([]);
  const [placeName, setPlaceName] = useState('');
  const [hexInput, setHexInput] = useState('');
  const [profiles, setProfiles] = useState<RecordingProfile[]>([]);
  const [profileName, setProfileName] = useState('');
  const [profileMode, setProfileMode] = useState<TransportMode>('vehicle');
  const [pinInput, setPinInput] = useState('');
  const [gear, setGear] = useState<Gear[]>([]);
  const [gearName, setGearName] = useState('');
  const [gearType, setGearType] = useState<GearType>('shoes');
  React.useEffect(() => { listGear().then(setGear); }, []);

  const saveGear = async () => {
    if (!gearName.trim()) return Alert.alert('Name needed', 'Give the gear a name.');
    const lifetimeM = gearType === 'shoes' ? 800000 : gearType === 'bike' ? 0 : 0; // shoes ~800 km default
    const serviceIntervalM = gearType === 'bike' ? 500000 : 0; // bike service ~500 km
    await addGear({ name: gearName.trim(), type: gearType, lifetimeM, serviceIntervalM });
    setGearName('');
    setGear(await listGear());
  };
  const toggleRetire = async (g: Gear) => { tap(); await updateGear(g.id, { retired: !g.retired }); setGear(await listGear()); };
  const deleteGear = async (id: string) => { tap(); await removeGear(id); setGear(await listGear()); };

  const [goals, setGoals] = useState<CustomGoal[]>([]);
  const [goalName, setGoalName] = useState('');
  const [goalMetric, setGoalMetric] = useState<GoalMetric>('distance');
  const [goalPeriod, setGoalPeriod] = useState<GoalPeriod>('week');
  const [goalTarget, setGoalTarget] = useState('');
  React.useEffect(() => { listGoals().then(setGoals); }, []);

  const saveGoal = async () => {
    const target = parseFloat(goalTarget);
    if (!goalName.trim() || !(target > 0)) return Alert.alert('Incomplete', 'Enter a name and a positive target.');
    await addGoal({ name: goalName.trim(), metric: goalMetric, period: goalPeriod, target });
    setGoalName(''); setGoalTarget('');
    setGoals(await listGoals());
  };
  const deleteGoal = async (id: string) => { tap(); await removeGoal(id); setGoals(await listGoals()); };
  const metricUnit = (m: GoalMetric) => (m === 'distance' ? 'km' : m === 'duration' ? 'min' : m === 'elevation' ? 'm' : 'trips');

  const [planned, setPlanned] = useState<PlannedWorkout[]>([]);
  const [planType, setPlanType] = useState<PlannedType>('easy');
  const [planOffset, setPlanOffset] = useState(0);
  const [planKm, setPlanKm] = useState('');
  React.useEffect(() => { listPlanned().then(setPlanned); }, []);

  const savePlanned = async () => {
    const km = planType === 'rest' ? 0 : parseFloat(planKm);
    if (planType !== 'rest' && !(km > 0)) return Alert.alert('Target needed', 'Enter a distance, or pick Rest.');
    const d = new Date();
    const dateMs = new Date(d.getFullYear(), d.getMonth(), d.getDate() + planOffset).getTime();
    await addPlanned({ dateMs, type: planType, targetKm: km || 0 });
    setPlanKm('');
    setPlanned(await listPlanned());
  };
  const deletePlanned = async (id: string) => { tap(); await removePlanned(id); setPlanned(await listPlanned()); };
  const offsetLabel = (n: number) => (n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : `+${n}d`);

  const [body, setBody] = useState<BodyEntry[]>([]);
  const [weightInput, setWeightInput] = useState('');
  React.useEffect(() => { listBodyEntries().then(setBody); }, []);
  const logWeight = async () => {
    const w = parseFloat(weightInput);
    if (!(w > 0)) return Alert.alert('Enter a weight', 'Weight must be a positive number (kg).');
    await addBodyEntry(w);
    setWeightInput('');
    setBody(await listBodyEntries());
  };
  const deleteBody = async (t: number) => { tap(); await removeBodyEntry(t); setBody(await listBodyEntries()); };

  const [templates, setTemplates] = useState<WorkoutTemplate[]>([]);
  const [tmplName, setTmplName] = useState('');
  const [tmplReps, setTmplReps] = useState('4');
  const [tmplHard, setTmplHard] = useState('120');
  const [tmplEasy, setTmplEasy] = useState('60');
  React.useEffect(() => { listTemplates().then(setTemplates); }, []);
  const saveTemplate = async () => {
    const reps = parseInt(tmplReps, 10), hard = parseInt(tmplHard, 10), easy = parseInt(tmplEasy, 10);
    if (!tmplName.trim() || !(reps > 0) || !(hard > 0)) return Alert.alert('Incomplete', 'Need a name, reps and a hard interval.');
    await addTemplate({ name: tmplName.trim(), warmupSec: 120, reps, hardSec: hard, easySec: easy || 0, cooldownSec: 120 });
    setTmplName('');
    setTemplates(await listTemplates());
  };
  const addPreset = async (p: Omit<WorkoutTemplate, 'id'>) => { tap(); await addTemplate(p); setTemplates(await listTemplates()); };

  const [collections, setCollections] = useState<SavedCollection[]>([]);
  const [collName, setCollName] = useState('');
  const [collMode, setCollMode] = useState<TransportMode | null>(null);
  const [collMinKm, setCollMinKm] = useState('');
  React.useEffect(() => { listCollections().then(setCollections); }, []);
  const saveCollection = async () => {
    if (!collName.trim()) return Alert.alert('Name needed', 'Give the collection a name.');
    const min = parseFloat(collMinKm);
    await addCollection(collName.trim(), { mode: collMode ?? undefined, minKm: min > 0 ? min : undefined });
    setCollName(''); setCollMinKm(''); setCollMode(null);
    setCollections(await listCollections());
  };
  const addCollPreset = async (name: string, spec: import('../collections/filter').FilterSpec) => { tap(); await addCollection(name, spec); setCollections(await listCollections()); };
  const deleteCollection = async (id: string) => { tap(); await removeCollection(id); setCollections(await listCollections()); };

  const [trash, setTrash] = useState<TrashEntry[]>([]);
  React.useEffect(() => { listTrash().then(setTrash); }, []);
  React.useEffect(() => { pendingUploadCount().then(setPendingCount); }, []);
  const restoreTrash = async (id: string) => { tap(); await restoreFromTrash(id); setTrash(await listTrash()); Alert.alert('Restored', 'Trip restored to your history.'); };
  const purgeTrash = async (id: string) => { tap(); await purgeFromTrash(id); setTrash(await listTrash()); };
  const clearTrash = () => {
    tap();
    Alert.alert('Empty trash?', 'Permanently deletes all trips in the trash.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Empty', style: 'destructive', onPress: async () => { await emptyTrash(); setTrash([]); } },
    ]);
  };

  const [courses, setCourses] = useState<SavedCourse[]>([]);
  React.useEffect(() => { listCourses().then(setCourses); }, []);
  const deleteCourse = async (id: string) => {
    tap();
    await removeCourse(id);
    if (settings.activeCourseId === id) update({ activeCourseId: '' });
    setCourses(await listCourses());
  };
  const reverseCourse = async (c: SavedCourse) => {
    tap();
    const route = reverseCourseRoute(c.route);
    await addCourse(`${c.name} (rev)`, route, courseLengthM(route));
    setCourses(await listCourses());
  };

  const backupAppData = async () => { tap(); try { await exportAppData(); } catch { Alert.alert('Backup failed'); } };
  const restoreAppData = async () => {
    tap();
    Alert.alert('Restore app data?', 'This overwrites settings, places, gear, goals, plans and more from the backup file.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Restore',
        style: 'destructive',
        onPress: async () => {
          try {
            const n = await importAppData();
            Alert.alert('Restored', n > 0 ? `${n} data section(s) restored. Restart to see all changes.` : 'Nothing imported.');
          } catch (e) {
            Alert.alert('Restore failed', e instanceof Error ? e.message : 'Invalid file.');
          }
        },
      },
    ]);
  };
  const deleteTemplate = async (id: string) => {
    tap();
    await removeTemplate(id);
    if (settings.activeWorkoutTemplateId === id) update({ activeWorkoutTemplateId: '' });
    setTemplates(await listTemplates());
  };

  const setPin = () => {
    if (!isValidPin(pinInput)) return Alert.alert('Invalid PIN', 'Use 4–8 digits.');
    update({ pinHash: hashPin(pinInput), appLockEnabled: true });
    setPinInput('');
    Alert.alert('PIN set', 'App lock is enabled.');
  };
  const clearPin = () => {
    update({ pinHash: '', appLockEnabled: false });
    Alert.alert('App lock off', 'PIN removed.');
  };
  const pruneNow = async () => {
    const all = await listTrips();
    const { prune } = partitionByRetention(all, { maxAgeDays: settings.retentionMaxAgeDays, maxCount: settings.retentionMaxCount });
    const sum = retentionSummary(prune);
    if (sum.count === 0) return Alert.alert('Nothing to prune', 'No trips exceed your retention policy.');
    Alert.alert('Prune old trips?', `This permanently deletes ${sum.count} trip(s).`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => { for (const t of prune) await deleteTrip(t.id); Alert.alert('Pruned', `${sum.count} trip(s) removed.`); } },
    ]);
  };

  React.useEffect(() => { listProfiles().then(setProfiles); }, []);

  const saveProfile = async () => {
    if (!profileName.trim()) return Alert.alert('Name needed', 'Give the profile a name.');
    await addProfile({ name: profileName.trim(), mode: profileMode, speedLimitKmh: settings.speedLimitKmh, gaugeStyle: settings.gaugeStyle });
    setProfileName('');
    setProfiles(await listProfiles());
  };
  const applyProfile = (p: RecordingProfile) => {
    tap();
    update({ speedLimitKmh: p.speedLimitKmh, gaugeStyle: p.gaugeStyle as typeof settings.gaugeStyle });
    Alert.alert('Profile applied', `${p.name}: limit ${p.speedLimitKmh || 'off'}, ${p.gaugeStyle} gauge.`);
  };
  const deleteProfile = async (id: string) => { tap(); await removeProfile(id); setProfiles(await listProfiles()); };

  React.useEffect(() => {
    totalDistanceM().then(setOdoM);
    listPlaces().then(setPlaces);
  }, []);

  const addCurrentPlace = async () => {
    tap();
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') return Alert.alert('Location needed', 'Grant location to save a place.');
      const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      await addPlace(placeName || 'Place', loc.coords.latitude, loc.coords.longitude);
      setPlaceName('');
      setPlaces(await listPlaces());
    } catch {
      Alert.alert('Could not get location');
    }
  };

  const deletePlace = async (id: string) => {
    tap();
    await removePlace(id);
    setPlaces(await listPlaces());
  };

  const calibrate = async () => {
    setCalibrating(true);
    speak('Hold the phone flat and still.');
    const cal = await runCalibration();
    setCalibrating(false);
    Alert.alert(
      'Calibration complete',
      `Gravity: ${cal.gravityMag.toFixed(2)} m/s²\nGyro bias: ${cal.gyroBias.gx.toFixed(3)}, ${cal.gyroBias.gy.toFixed(3)}, ${cal.gyroBias.gz.toFixed(3)} rad/s`
    );
  };

  const setHome = async () => {
    tap();
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') return Alert.alert('Location needed', 'Grant location to set home.');
      const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      update({ homeLat: loc.coords.latitude, homeLon: loc.coords.longitude });
      Alert.alert('Home set', 'Current location saved as home (used for privacy zones and ETA).');
    } catch {
      Alert.alert('Could not get location');
    }
  };

  const exportSettings = async () => {
    tap();
    try {
      const uri = `${FileSystem.cacheDirectory}speedometer-settings.json`;
      await FileSystem.writeAsStringAsync(uri, JSON.stringify(settings, null, 2));
      if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(uri, { mimeType: 'application/json' });
    } catch {
      Alert.alert('Export failed');
    }
  };
  const importSettings = async () => {
    tap();
    try {
      const res = await DocumentPicker.getDocumentAsync({ type: ['application/json', '*/*'] });
      if (res.canceled || !res.assets?.[0]) return;
      const raw = await FileSystem.readAsStringAsync(res.assets[0].uri);
      update(JSON.parse(raw));
      Alert.alert('Settings imported');
    } catch {
      Alert.alert('Import failed', 'Not a valid settings file.');
    }
  };

  const clearData = () => {
    Alert.alert('Clear all trips?', 'This permanently deletes all saved trips on this device.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete all', style: 'destructive', onPress: async () => { await clearAllTrips(); Alert.alert('Cleared', 'All trips deleted.'); } },
    ]);
  };

  const restore = async () => {
    setSyncing(true);
    try {
      const n = await restoreCloudTrips();
      Alert.alert('Cloud sync', n > 0 ? `Restored ${n} trip(s).` : 'No new trips to restore.');
    } catch {
      Alert.alert('Cloud sync', 'Failed — check Firebase setup and connection.');
    } finally {
      setSyncing(false);
    }
  };

  const retryPending = async () => {
    tap();
    setSyncing(true);
    try {
      const { uploaded, remaining } = await flushPendingUploads(reuploadTripById);
      setPendingCount(remaining);
      Alert.alert('Cloud sync', uploaded > 0 ? `Synced ${uploaded} pending trip(s). ${remaining} still queued.` : 'Nothing to retry right now.');
    } catch {
      Alert.alert('Cloud sync', 'Retry failed — check connection.');
    } finally {
      setSyncing(false);
    }
  };

  const limitDisplay = (kmh: number) =>
    kmh === 0 ? 'Off' : settings.units === 'kmh' ? `${kmh}` : `${Math.round(kmh * 0.621371)}`;
  const unitLabel = settings.units === 'kmh' ? 'km/h' : 'mph';

  return (
    <ScrollView style={{ backgroundColor: palette.bg }} contentContainerStyle={styles.container}>
      <Text style={[styles.h1, { color: palette.text }]}>{tr('tab.settings')}</Text>

      <View style={styles.settingsSearchRow}>
        <TextInput
          style={[styles.input, { flex: 1 }]}
          value={query}
          onChangeText={setQuery}
          placeholder="Search settings…"
          placeholderTextColor="#5b6577"
          autoCapitalize="none"
        />
        {query.length > 0
          ? <Pressable onPress={() => { tap(); setQuery(''); }}><Text style={styles.actionText}>Clear</Text></Pressable>
          : (
            <>
              <Pressable onPress={() => { tap(); expandAll(); }}><Text style={styles.actionText}>Expand</Text></Pressable>
              <Pressable onPress={() => { tap(); collapseAll(); }}><Text style={styles.actionText}>Collapse</Text></Pressable>
            </>
          )}
      </View>

      <Section title={tr('settings.units')}>
        <Segmented
          options={[
            { key: 'kmh', label: 'km/h' },
            { key: 'mph', label: 'mph' },
          ]}
          value={settings.units}
          onChange={(v) => update({ units: v as 'kmh' | 'mph' })}
        />
      </Section>

      <Section title={`Speed limit alert (${unitLabel})`}>
        <Chips
          options={LIMITS_KMH.map((k) => ({ key: String(k), label: limitDisplay(k) }))}
          value={String(settings.speedLimitKmh)}
          onChange={(v) => update({ speedLimitKmh: Number(v) })}
        />
        <Toggle label="Alerts enabled" value={settings.alertsEnabled} onChange={(v) => update({ alertsEnabled: v })} />
        <Toggle label="Auto limit by transport mode" value={settings.perModeLimits} onChange={(v) => update({ perModeLimits: v })} />
      </Section>

      <Section title="Speed-limit sign recognition (camera)">
        <Toggle label="Detect speed-limit signs" value={settings.signRecognitionEnabled} onChange={(v) => update({ signRecognitionEnabled: v })} />
        <Toggle label="Warn when over the detected limit" value={settings.overspeedSignAlert} onChange={(v) => update({ overspeedSignAlert: v })} />
        <Chips
          options={[0, 0.05, 0.1, 0.15].map((p) => ({ key: String(p), label: p === 0 ? 'Exact' : `+${Math.round(p * 100)}%` }))}
          value={String(settings.overspeedTolerancePct)}
          onChange={(v) => update({ overspeedTolerancePct: Number(v) })}
        />
        <Text style={styles.note}>On-device CV (signs.tflite). Needs the camera dev-build + a trained model — see README.</Text>
      </Section>

      <Section title="Lane assist (camera)">
        <Toggle label="Lane segmentation + departure warning" value={settings.laneAssistEnabled} onChange={(v) => update({ laneAssistEnabled: v })} />
        <Toggle label="Show sign detection boxes" value={settings.showDetectionBoxes} onChange={(v) => update({ showDetectionBoxes: v })} />
        <Toggle label="Forward-collision / following-distance" value={settings.forwardCollisionEnabled} onChange={(v) => update({ forwardCollisionEnabled: v })} />
        <Toggle label="Visual-odometry speed (GPS-dropout backup)" value={settings.visualOdometryEnabled} onChange={(v) => update({ visualOdometryEnabled: v })} />
        <Text style={styles.note}>On-device segmentation (lanes_seg.tflite), sign detection (signs_det.tflite), monocular depth (depth.tflite) + optical-flow VO (Lucas–Kanade baseline; optional flow.tflite). Needs the camera dev-build — see README.</Text>
      </Section>

      <Section title="Driver monitoring (front camera)">
        <Toggle label="Drowsiness / distraction monitoring" value={settings.driverMonitorEnabled} onChange={(v) => update({ driverMonitorEnabled: v })} />
        <Text style={styles.note}>On-device face landmarks (face_landmarks.tflite) → EAR / PERCLOS / yawn / head-pose → drowsiness & distraction alerts. Needs the front-camera dev-build + a trained model — see README.</Text>
      </Section>

      <Section title="Road-condition awareness (camera)">
        <Toggle label="Weather / surface scene + safe-speed advice" value={settings.sceneUnderstandingEnabled} onChange={(v) => update({ sceneUnderstandingEnabled: v })} />
        <Text style={styles.note}>Classifies weather / time-of-day / road surface → estimated grip + condition-aware speed advice (tightens the collision warning). Works with a brightness/contrast heuristic; optional scene.tflite upgrades accuracy.</Text>
      </Section>

      <Section title="Traffic-light assist (camera)">
        <Toggle label="Signal state + dilemma-zone / red-light warning" value={settings.trafficLightEnabled} onChange={(v) => update({ trafficLightEnabled: v })} />
        <Text style={styles.note}>Reads the signal (red/amber/green) and advises stop/go on amber using your speed + estimated grip; warns if you can't stop for a red. Works with an HSV colour classifier; optional traffic_light.tflite upgrades accuracy.</Text>
      </Section>

      <Section title="Unified driving-risk HUD">
        <Toggle label="Fuse all hazards into one risk meter + alert" value={settings.unifiedRiskHudEnabled} onChange={(v) => update({ unifiedRiskHudEnabled: v })} />
        <Text style={styles.note}>Combines collision, lane, drowsiness, overspeed, red-light and road-condition signals into a single risk score and surfaces only the most important alert (with cooldowns) instead of many competing warnings. Pure on-device fusion — no extra model.</Text>
      </Section>

      <Section title={`Gauge maximum (${unitLabel})`}>
        <Chips
          options={GAUGE_MAX.map((k) => ({
            key: String(k),
            label: settings.units === 'kmh' ? String(k) : String(Math.round(k * 0.621371)),
          }))}
          value={String(settings.gaugeMaxKmh)}
          onChange={(v) => update({ gaugeMaxKmh: Number(v) })}
        />
      </Section>

      <Section title="Accent">
        <View style={styles.accents}>
          {ACCENTS.map((c) => (
            <Pressable
              key={c}
              onPress={() => {
                tap();
                update({ accent: c });
              }}
              accessibilityRole="button"
              accessibilityLabel={`Accent colour ${c}`}
              accessibilityState={{ selected: settings.accent === c }}
              style={[styles.swatch, { backgroundColor: c }, settings.accent === c && styles.swatchOn]}
            />
          ))}
        </View>
        <View style={styles.placeAddRow}>
          <TextInput
            style={[styles.input, { flex: 1 }]}
            value={hexInput}
            onChangeText={setHexInput}
            placeholder="Custom hex e.g. #ff8800"
            placeholderTextColor="#5b6577"
            autoCapitalize="none"
          />
          <Pressable
            style={[styles.action, { paddingHorizontal: 16 }]}
            onPress={() => {
              const hex = normalizeHex(hexInput);
              if (hex) { tap(); update({ accent: hex }); setHexInput(''); }
              else Alert.alert('Invalid colour', 'Enter a hex like #ff8800 or #f80.');
            }}
          >
            <Text style={styles.actionText}>Apply</Text>
          </Pressable>
        </View>
        {(() => {
          const ratio = contrastRatio(settings.accent, '#0b0f1a');
          return (
            <Text style={[styles.note, { color: meetsAA(ratio, true) ? '#5b6577' : '#ffb84d' }]}>
              Accent contrast on dark UI: {ratio}:1 {meetsAA(ratio, true) ? '✓' : '— low, consider a brighter colour'}
            </Text>
          );
        })()}
        {settings.colorBlindMode !== 'none' && (
          <View style={styles.accents}>
            {colorBlindAccents(settings.colorBlindMode).map((c) => (
              <Pressable key={c} onPress={() => { tap(); update({ accent: c }); }} accessibilityRole="button" accessibilityLabel={`Colour-blind-safe accent ${c}`} accessibilityState={{ selected: settings.accent === c }} style={[styles.swatch, { backgroundColor: c }, settings.accent === c && styles.swatchOn]} />
            ))}
          </View>
        )}
      </Section>

      <Section title="Accessibility">
        <Text style={styles.note}>Colour-blind-friendly palette for accents & gauge zones.</Text>
        <Chips
          options={(['none', 'deuteranopia', 'protanopia', 'tritanopia'] as ColorBlindMode[]).map((m) => ({ key: m, label: m === 'none' ? 'Off' : m.slice(0, 4) }))}
          value={settings.colorBlindMode}
          onChange={(v) => update({ colorBlindMode: v as ColorBlindMode })}
        />
        <Text style={styles.note}>Speed readout size</Text>
        <Chips
          options={[0.85, 1, 1.25, 1.5].map((s) => ({ key: String(s), label: `${Math.round(s * 100)}%` }))}
          value={String(settings.fontScale)}
          onChange={(v) => update({ fontScale: Number(v) })}
        />
      </Section>

      <Section title="Live gauge tiles">
        <Text style={styles.note}>Show or hide the optional live readouts on the speedometer.</Text>
        {OPTIONAL_TILES.map((key) => (
          <Toggle
            key={key}
            label={({ grade: 'Live grade %', vam: 'Climb rate (VAM)', bearing: 'Bearing to destination', vsLast: 'vs last trip of mode' } as Record<TileKey, string>)[key]}
            value={tileVisible(key, settings.hiddenTiles)}
            onChange={() => update({ hiddenTiles: toggleTile(settings.hiddenTiles, key) })}
          />
        ))}
      </Section>

      <Section title="Planned workouts">
        <Text style={styles.note}>Schedule sessions; they auto-complete when a matching trip is recorded.</Text>
        <View style={styles.chips}>
          {[0, 1, 2, 3, 4, 5, 6].map((n) => (
            <Pressable key={n} onPress={() => setPlanOffset(n)} style={[styles.chip, planOffset === n && styles.chipOn]}>
              <Text style={[styles.chipText, planOffset === n && styles.chipTextOn]}>{offsetLabel(n)}</Text>
            </Pressable>
          ))}
        </View>
        <View style={styles.chips}>
          {(['easy', 'long', 'intervals', 'rest'] as PlannedType[]).map((ty) => (
            <Pressable key={ty} onPress={() => setPlanType(ty)} style={[styles.chip, planType === ty && styles.chipOn]}>
              <Text style={[styles.chipText, planType === ty && styles.chipTextOn]}>{ty}</Text>
            </Pressable>
          ))}
        </View>
        {planType !== 'rest' && (
          <TextInput style={styles.input} value={planKm} onChangeText={setPlanKm} keyboardType="decimal-pad" placeholder="Target km" placeholderTextColor="#5b6577" />
        )}
        <Pressable style={styles.action} onPress={savePlanned}><Text style={styles.actionText}>Add to plan</Text></Pressable>
        {planned.slice().sort((a, b) => a.dateMs - b.dateMs).map((p) => (
          <View key={p.id} style={styles.placeRow}>
            <Text style={styles.placeName}>{new Date(p.dateMs).toLocaleDateString()} · {p.type}{p.targetKm > 0 ? ` ${p.targetKm}km` : ''}</Text>
            <Pressable onPress={() => deletePlanned(p.id)}><Text style={styles.placeDelete}>Remove</Text></Pressable>
          </View>
        ))}
        {planned.length === 0 && <Text style={styles.note}>No planned sessions.</Text>}
      </Section>

      <Section title="Custom goals">
        <Text style={styles.note}>Flexible goals beyond the built-in distance ones. Track progress in Stats.</Text>
        <View style={styles.placeAddRow}>
          <TextInput style={[styles.input, { flex: 2 }]} value={goalName} onChangeText={setGoalName} placeholder="Goal name" placeholderTextColor="#5b6577" />
          <TextInput style={[styles.input, { flex: 1 }]} value={goalTarget} onChangeText={setGoalTarget} keyboardType="decimal-pad" placeholder={`Target (${metricUnit(goalMetric)})`} placeholderTextColor="#5b6577" />
        </View>
        <View style={styles.chips}>
          {(['distance', 'duration', 'elevation', 'trips'] as GoalMetric[]).map((m) => (
            <Pressable key={m} onPress={() => setGoalMetric(m)} style={[styles.chip, goalMetric === m && styles.chipOn]}>
              <Text style={[styles.chipText, goalMetric === m && styles.chipTextOn]}>{m}</Text>
            </Pressable>
          ))}
        </View>
        <View style={styles.chips}>
          {(['week', 'month', 'year', 'all'] as GoalPeriod[]).map((p) => (
            <Pressable key={p} onPress={() => setGoalPeriod(p)} style={[styles.chip, goalPeriod === p && styles.chipOn]}>
              <Text style={[styles.chipText, goalPeriod === p && styles.chipTextOn]}>{p}</Text>
            </Pressable>
          ))}
        </View>
        <Pressable style={styles.action} onPress={saveGoal}><Text style={styles.actionText}>Add goal</Text></Pressable>
        {goals.map((g) => (
          <View key={g.id} style={styles.placeRow}>
            <Text style={styles.placeName}>{g.name} · {g.target} {metricUnit(g.metric)}/{g.period}</Text>
            <Pressable onPress={() => deleteGoal(g.id)}><Text style={styles.placeDelete}>Remove</Text></Pressable>
          </View>
        ))}
        {goals.length === 0 && <Text style={styles.note}>No custom goals yet.</Text>}
      </Section>

      <Section title="Gear">
        <Text style={styles.note}>Track mileage on shoes, bikes, etc. Assign gear to trips in their detail view.</Text>
        <View style={styles.placeAddRow}>
          <TextInput style={[styles.input, { flex: 1 }]} value={gearName} onChangeText={setGearName} placeholder="Gear name" placeholderTextColor="#5b6577" />
          <Pressable style={[styles.action, { paddingHorizontal: 16 }]} onPress={saveGear}><Text style={styles.actionText}>Add</Text></Pressable>
        </View>
        <View style={styles.chips}>
          {(['shoes', 'bike', 'other'] as GearType[]).map((ty) => (
            <Pressable key={ty} onPress={() => setGearType(ty)} style={[styles.chip, gearType === ty && styles.chipOn]}>
              <Text style={[styles.chipText, gearType === ty && styles.chipTextOn]}>{ty}</Text>
            </Pressable>
          ))}
        </View>
        {gear.map((g) => (
          <View key={g.id} style={styles.placeRow}>
            <Text style={[styles.placeName, g.retired && { color: '#5b6577', textDecorationLine: 'line-through' }]}>{g.name} · {g.type}</Text>
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <Pressable onPress={() => toggleRetire(g)}><Text style={styles.actionText}>{g.retired ? 'Unretire' : 'Retire'}</Text></Pressable>
              <Pressable onPress={() => deleteGear(g.id)}><Text style={styles.placeDelete}>Remove</Text></Pressable>
            </View>
          </View>
        ))}
        {gear.length === 0 && <Text style={styles.note}>No gear yet.</Text>}
      </Section>

      <Section title="Recording profiles">
        <Text style={styles.note}>Save the current speed-limit + gauge style as a one-tap preset.</Text>
        <View style={styles.placeAddRow}>
          <TextInput style={[styles.input, { flex: 1 }]} value={profileName} onChangeText={setProfileName} placeholder="Profile name" placeholderTextColor="#5b6577" />
          <Pressable style={[styles.action, { paddingHorizontal: 16 }]} onPress={saveProfile}><Text style={styles.actionText}>Save</Text></Pressable>
        </View>
        <View style={styles.chips}>
          {MODES.map((m) => (
            <Pressable key={m} onPress={() => setProfileMode(m as TransportMode)} style={[styles.chip, profileMode === m && styles.chipOn]}>
              <Text style={[styles.chipText, profileMode === m && styles.chipTextOn]}>{m}</Text>
            </Pressable>
          ))}
        </View>
        {profiles.map((p) => (
          <View key={p.id} style={styles.placeRow}>
            <Pressable style={{ flex: 1 }} onPress={() => applyProfile(p)}>
              <Text style={styles.placeName}>{p.name}</Text>
              <Text style={styles.note}>{p.mode} · limit {p.speedLimitKmh || 'off'} · {p.gaugeStyle}</Text>
            </Pressable>
            <Pressable onPress={() => deleteProfile(p.id)}><Text style={styles.placeDelete}>Remove</Text></Pressable>
          </View>
        ))}
        {profiles.length === 0 && <Text style={styles.note}>No profiles yet.</Text>}
      </Section>

      <Section title="Layout density">
        <Segmented
          options={[{ key: 'comfortable', label: 'Comfortable' }, { key: 'compact', label: 'Compact' }]}
          value={settings.density}
          onChange={(v) => update({ density: v as typeof settings.density })}
        />
      </Section>

      <Section title={tr('settings.language')}>
        <Chips
          options={LOCALES.map((l) => ({ key: l.key, label: l.label }))}
          value={settings.locale}
          onChange={(v) => update({ locale: v })}
        />
      </Section>

      <Section title={tr('settings.theme')}>
        <Chips
          options={[
            { key: 'midnight', label: 'Midnight' },
            { key: 'slate', label: 'Slate' },
            { key: 'carbon', label: 'Carbon' },
            { key: 'light', label: 'Light' },
          ]}
          value={settings.theme}
          onChange={(v) => update({ theme: v as 'midnight' | 'slate' | 'carbon' | 'light' })}
        />
        <Toggle label="Auto day/night (needs home set)" value={settings.autoTheme} onChange={(v) => update({ autoTheme: v })} />
      </Section>

      <Section title="Gauge style">
        <Segmented
          options={[
            { key: 'arc', label: 'Arc' },
            { key: 'analog', label: 'Analog' },
            { key: 'digital', label: 'Digital' },
          ]}
          value={settings.gaugeStyle}
          onChange={(v) => update({ gaugeStyle: v as 'arc' | 'analog' | 'digital' })}
        />
        <Toggle label="Auto gauge maximum" value={settings.autoGaugeMax} onChange={(v) => update({ autoGaugeMax: v })} />
      </Section>

      <Section title="Gauge colour zones">
        <Text style={styles.note}>Amber / red thresholds as a percentage of the gauge maximum.</Text>
        <Chips
          options={[0.6, 0.7, 0.8].map((p) => ({ key: String(p), label: `Amber ${Math.round(p * 100)}%` }))}
          value={String(settings.gaugeAmberPct)}
          onChange={(v) => update({ gaugeAmberPct: Number(v) })}
        />
        <Chips
          options={[0.85, 0.9, 0.95].map((p) => ({ key: String(p), label: `Red ${Math.round(p * 100)}%` }))}
          value={String(settings.gaugeRedPct)}
          onChange={(v) => update({ gaugeRedPct: Number(v) })}
        />
      </Section>

      <Section title="Virtual pacer (target speed)">
        <Chips
          options={[0, 10, 20, 30].map((k) => ({
            key: String(k),
            label: k === 0 ? 'Off' : settings.units === 'kmh' ? `${k}` : `${Math.round(k * 0.621371)}`,
          }))}
          value={String(settings.virtualPacerKmh)}
          onChange={(v) => update({ virtualPacerKmh: Number(v) })}
        />
        <Toggle label="Race a ghost at pacer speed" value={settings.ghostEnabled} onChange={(v) => update({ ghostEnabled: v })} />
        <Toggle label="Show pace (min/km) for walk & run" value={settings.preferPaceForRunWalk} onChange={(v) => update({ preferPaceForRunWalk: v })} />
      </Section>

      <Section title="Voice">
        <Toggle label="Spoken speed read-outs" value={settings.voiceEnabled} onChange={(v) => update({ voiceEnabled: v })} />
        {settings.voiceEnabled && (
          <Chips
            options={VOICE_INTERVALS.map((s) => ({ key: String(s), label: s === 0 ? 'Off' : `${s}s` }))}
            value={String(settings.voiceIntervalSec)}
            onChange={(v) => update({ voiceIntervalSec: Number(v) })}
          />
        )}
        <Toggle label="Speak over-limit warnings" value={settings.voiceAlerts} onChange={(v) => update({ voiceAlerts: v })} />
        <Toggle label="Announce each km/mi" value={settings.voiceMilestones} onChange={(v) => update({ voiceMilestones: v })} />
        {settings.voiceMilestones && (
          <Toggle label="Include pace + goal cues in splits" value={settings.voiceSplitPace} onChange={(v) => update({ voiceSplitPace: v })} />
        )}
        <Toggle label="Workout segment cues" value={settings.voiceWorkoutCues} onChange={(v) => update({ voiceWorkoutCues: v })} />
        <Toggle label="End-of-trip spoken summary" value={settings.voiceSummary} onChange={(v) => update({ voiceSummary: v })} />
      </Section>

      <Section title="Smoothing strength">
        <Segmented
          options={[
            { key: 'auto', label: 'Auto' },
            { key: 'low', label: 'Low' },
            { key: 'med', label: 'Med' },
            { key: 'high', label: 'High' },
          ]}
          value={settings.smoothing}
          onChange={(v) => update({ smoothing: v as 'auto' | 'low' | 'med' | 'high' })}
        />
      </Section>

      <Section title="Home, privacy & ETA">
        <Pressable style={styles.action} onPress={setHome}>
          <Text style={styles.actionText}>{settings.homeLat != null ? 'Update home location' : 'Set home to current location'}</Text>
        </Pressable>
        <Text style={styles.note}>Privacy zone radius — trims route ends near home from shared/exported tracks.</Text>
        <Chips
          options={PRIVACY_M.map((m) => ({ key: String(m), label: m === 0 ? 'Off' : `${m}m` }))}
          value={String(settings.privacyRadiusM)}
          onChange={(v) => update({ privacyRadiusM: Number(v) })}
        />
        <Toggle label="Show ETA to home" value={settings.showEtaHome} onChange={(v) => update({ showEtaHome: v })} />
      </Section>

      <Section title="Driving safety">
        <Text style={styles.note}>Reaction time used for the live stopping-distance estimate.</Text>
        <Chips
          options={[0.7, 1.0, 1.5, 2.0].map((s) => ({ key: String(s), label: `${s}s` }))}
          value={String(settings.reactionTimeSec)}
          onChange={(v) => update({ reactionTimeSec: Number(v) })}
        />
        <Text style={styles.note}>Fatigue break reminder after continuous driving.</Text>
        <Chips
          options={[0, 90, 120, 180].map((m) => ({ key: String(m), label: m === 0 ? 'Off' : `${m}m` }))}
          value={String(settings.breakReminderMin)}
          onChange={(v) => update({ breakReminderMin: Number(v) })}
        />
        <Toggle label="Live stopping / following distance" value={settings.showStoppingDistance} onChange={(v) => update({ showStoppingDistance: v })} />
      </Section>

      <Section title="Daily reminder">
        <Text style={styles.note}>A local nudge to move if you haven't yet that day.</Text>
        <Toggle
          label="Daily reminder"
          value={settings.dailyReminderEnabled}
          onChange={(v) => {
            update({ dailyReminderEnabled: v });
            if (v) scheduleDailyReminder(settings.dailyReminderHour).catch(() => {});
            else cancelDailyReminder().catch(() => {});
          }}
        />
        {settings.dailyReminderEnabled && (
          <>
            <Text style={styles.note}>Reminder time</Text>
            <Chips
              options={[8, 12, 17, 18, 20].map((h) => ({ key: String(h), label: `${((h + 11) % 12) + 1}${h < 12 ? 'am' : 'pm'}` }))}
              value={String(settings.dailyReminderHour)}
              onChange={(v) => { update({ dailyReminderHour: Number(v) }); scheduleDailyReminder(Number(v)).catch(() => {}); }}
            />
          </>
        )}
      </Section>

      <Section title="Maps">
        <Text style={styles.note}>Which app opens when you share a trip's route link.</Text>
        <Segmented
          options={[{ key: 'osm', label: 'OSM' }, { key: 'google', label: 'Google' }, { key: 'apple', label: 'Apple' }]}
          value={settings.mapProvider}
          onChange={(v) => update({ mapProvider: v as typeof settings.mapProvider })}
        />
      </Section>

      <Section title="Activity feed">
        <Text style={styles.note}>How many recent items to show in the Stats activity feed.</Text>
        <Chips
          options={[10, 25, 50].map((n) => ({ key: String(n), label: `${n}` }))}
          value={String(settings.feedLength)}
          onChange={(v) => update({ feedLength: Number(v) })}
        />
        <Toggle label="On-this-day / anniversary hints" value={settings.showOnThisDay} onChange={(v) => update({ showOnThisDay: v })} />
        <Toggle label="Smart recommendations" value={settings.showRecommendations} onChange={(v) => update({ showRecommendations: v })} />
      </Section>

      <Section title="Training">
        <Toggle label="Show readiness hint on speedometer" value={settings.showReadiness} onChange={(v) => update({ showReadiness: v })} />
        <Toggle label="Show mark-spot (waypoint) buttons" value={settings.showWaypointButtons} onChange={(v) => update({ showWaypointButtons: v })} />
        <Toggle label="Daylight-remaining hint" value={settings.showDaylight} onChange={(v) => update({ showDaylight: v })} />
      </Section>

      <Section title="Weekly recap">
        <Text style={styles.note}>A weekly notification summarizing your week's activity.</Text>
        <Toggle
          label="Weekly recap notification"
          value={settings.weeklyRecapEnabled}
          onChange={(v) => {
            update({ weeklyRecapEnabled: v });
            if (v) scheduleWeeklyRecap(settings.weeklyRecapDay, settings.weeklyRecapHour).catch(() => {});
            else cancelWeeklyRecap().catch(() => {});
          }}
        />
        {settings.weeklyRecapEnabled && (
          <>
            <Text style={styles.note}>Day</Text>
            <Chips
              options={[0, 1, 2, 3, 4, 5, 6].map((d) => ({ key: String(d), label: weekdayName(d).slice(0, 3) }))}
              value={String(settings.weeklyRecapDay)}
              onChange={(v) => { update({ weeklyRecapDay: Number(v) }); scheduleWeeklyRecap(Number(v), settings.weeklyRecapHour).catch(() => {}); }}
            />
            <Text style={styles.note}>Time</Text>
            <Chips
              options={[9, 12, 18, 20].map((h) => ({ key: String(h), label: `${((h + 11) % 12) + 1}${h < 12 ? 'am' : 'pm'}` }))}
              value={String(settings.weeklyRecapHour)}
              onChange={(v) => { update({ weeklyRecapHour: Number(v) }); scheduleWeeklyRecap(settings.weeklyRecapDay, Number(v)).catch(() => {}); }}
            />
            <Pressable style={styles.action} onPress={async () => { tap(); const t = await listTrips(); Alert.alert('This week', weeklyRecapText(t, settings.units)); }}>
              <Text style={styles.actionText}>Preview recap</Text>
            </Pressable>
          </>
        )}
      </Section>

      <Section title="App lock (PIN)">
        <Text style={styles.note}>Require a 4–8 digit PIN to open the app. Re-locks when backgrounded.</Text>
        {settings.pinHash ? (
          <Pressable style={styles.action} onPress={clearPin}><Text style={styles.actionText}>Remove PIN (lock off)</Text></Pressable>
        ) : (
          <View style={styles.placeAddRow}>
            <TextInput style={[styles.input, { flex: 1 }]} value={pinInput} onChangeText={setPinInput} keyboardType="number-pad" secureTextEntry placeholder="New PIN (4–8 digits)" placeholderTextColor="#5b6577" />
            <Pressable style={[styles.action, { paddingHorizontal: 16 }]} onPress={setPin}><Text style={styles.actionText}>Set</Text></Pressable>
          </View>
        )}
        {settings.pinHash !== '' && <Toggle label="App lock enabled" value={settings.appLockEnabled} onChange={(v) => update({ appLockEnabled: v })} />}
      </Section>

      <Section title="Data retention">
        <Text style={styles.note}>Auto-prune keeps storage tidy. Delete trips older than:</Text>
        <Chips
          options={[0, 90, 180, 365].map((d) => ({ key: String(d), label: d === 0 ? 'Off' : `${d}d` }))}
          value={String(settings.retentionMaxAgeDays)}
          onChange={(v) => update({ retentionMaxAgeDays: Number(v) })}
        />
        <Text style={styles.note}>Or keep at most:</Text>
        <Chips
          options={[0, 100, 250, 500].map((c) => ({ key: String(c), label: c === 0 ? 'Off' : `${c}` }))}
          value={String(settings.retentionMaxCount)}
          onChange={(v) => update({ retentionMaxCount: Number(v) })}
        />
        {(settings.retentionMaxAgeDays > 0 || settings.retentionMaxCount > 0) && (
          <Pressable style={styles.action} onPress={pruneNow}><Text style={styles.actionText}>Prune old trips now</Text></Pressable>
        )}
      </Section>

      <Section title="Courses to follow">
        <Text style={styles.note}>Save a course (TripDetail → Course) and set one active to track progress + off-course on the gauge.</Text>
        {courses.map((c) => {
          const active = settings.activeCourseId === c.id;
          const recSec = courseRecordedSec(c.route);
          const gain = courseElevationGainM(c.route);
          const diff = courseDifficultyScore(c.lengthM, gain);
          const cat = courseClimbCategory(c.route, c.lengthM);
          const diffColor = diff >= 70 ? '#ff6b6b' : diff >= 40 ? '#ffb84d' : '#37e6a0';
          return (
            <View key={c.id} style={styles.placeRow}>
              <Pressable style={{ flex: 1 }} onPress={() => { tap(); update({ activeCourseId: active ? '' : c.id }); }}>
                <Text style={[styles.placeName, active && { color: settings.accent }]}>{active ? '✓ ' : ''}{c.name}</Text>
                <Text style={styles.note}>{(c.lengthM / 1000).toFixed(1)} km · {gain} m climb · max {courseMaxGradePct(c.route)}%{recSec > 0 ? ` · PR ${Math.floor(recSec / 60)}:${String(recSec % 60).padStart(2, '0')}` : ''}</Text>
                <Text style={[styles.note, { color: diffColor }]}>Difficulty {diff}/100{cat !== 'none' ? ` · ${climbLabel(cat)} climb` : ''} · {detectTurns(c.route).length} turns</Text>
              </Pressable>
              <Pressable onPress={() => reverseCourse(c)} style={{ marginRight: 12 }}><Text style={styles.actionText}>Reverse</Text></Pressable>
              <Pressable onPress={() => deleteCourse(c.id)}><Text style={styles.placeDelete}>Remove</Text></Pressable>
            </View>
          );
        })}
        {courses.length === 0 && <Text style={styles.note}>No saved courses yet.</Text>}
        {courses.length > 0 && <Toggle label="Race the course ghost (recorded pace)" value={settings.courseGhostEnabled} onChange={(v) => update({ courseGhostEnabled: v })} />}
        {courses.length > 0 && <Toggle label="Turn-by-turn cues" value={settings.courseTurnCues} onChange={(v) => update({ courseTurnCues: v })} />}
      </Section>

      <Section title="Smart collections">
        <Text style={styles.note}>Saved trip filters you can apply with one tap in Trips.</Text>
        <View style={styles.placeAddRow}>
          <TextInput style={[styles.input, { flex: 2 }]} value={collName} onChangeText={setCollName} placeholder="Collection name" placeholderTextColor="#5b6577" />
          <TextInput style={[styles.input, { flex: 1 }]} value={collMinKm} onChangeText={setCollMinKm} keyboardType="decimal-pad" placeholder="min km" placeholderTextColor="#5b6577" />
        </View>
        <View style={styles.chips}>
          {MODES.map((m) => (
            <Pressable key={m} onPress={() => setCollMode((c) => (c === m ? null : m as TransportMode))} style={[styles.chip, collMode === m && styles.chipOn]}>
              <Text style={[styles.chipText, collMode === m && styles.chipTextOn]}>{m}</Text>
            </Pressable>
          ))}
          <Pressable style={[styles.chip, styles.chipOn]} onPress={saveCollection}><Text style={[styles.chipText, styles.chipTextOn]}>+ Save</Text></Pressable>
        </View>
        <View style={styles.chips}>
          {presetCollections().map((p) => (
            <Pressable key={p.name} onPress={() => addCollPreset(p.name, p.spec)} style={styles.chip}><Text style={styles.chipText}>+ {p.name}</Text></Pressable>
          ))}
        </View>
        {collections.map((c) => (
          <View key={c.id} style={styles.placeRow}>
            <Text style={styles.placeName}>{c.name} · <Text style={styles.note}>{describeSpec(c.spec)}</Text></Text>
            <Pressable onPress={() => deleteCollection(c.id)}><Text style={styles.placeDelete}>Remove</Text></Pressable>
          </View>
        ))}
        {collections.length === 0 && <Text style={styles.note}>No collections yet — add one or tap a preset.</Text>}
      </Section>

      <Section title="Fueling & hydration">
        <Text style={styles.note}>Timed drink/eat reminders during a trip (great for long rides).</Text>
        <Toggle label="Fueling reminders" value={settings.fuelRemindersEnabled} onChange={(v) => update({ fuelRemindersEnabled: v })} />
        {settings.fuelRemindersEnabled && (
          <>
            <Text style={styles.note}>Drink every (min)</Text>
            <Chips
              options={[10, 15, 20, 30].map((m) => ({ key: String(m), label: `${m}` }))}
              value={String(settings.drinkIntervalMin)}
              onChange={(v) => update({ drinkIntervalMin: Number(v) })}
            />
            <Text style={styles.note}>Eat every (min)</Text>
            <Chips
              options={[30, 45, 60, 90].map((m) => ({ key: String(m), label: `${m}` }))}
              value={String(settings.eatIntervalMin)}
              onChange={(v) => update({ eatIntervalMin: Number(v) })}
            />
          </>
        )}
      </Section>

      <Section title="Workout templates">
        <Text style={styles.note}>Save named interval workouts and pick one to run live.</Text>
        <View style={styles.placeAddRow}>
          <TextInput style={[styles.input, { flex: 2 }]} value={tmplName} onChangeText={setTmplName} placeholder="Template name" placeholderTextColor="#5b6577" />
          <Pressable style={[styles.action, { paddingHorizontal: 16 }]} onPress={saveTemplate}><Text style={styles.actionText}>Save</Text></Pressable>
        </View>
        <View style={styles.placeAddRow}>
          <TextInput style={[styles.input, { flex: 1 }]} value={tmplReps} onChangeText={setTmplReps} keyboardType="number-pad" placeholder="reps" placeholderTextColor="#5b6577" />
          <TextInput style={[styles.input, { flex: 1 }]} value={tmplHard} onChangeText={setTmplHard} keyboardType="number-pad" placeholder="hard s" placeholderTextColor="#5b6577" />
          <TextInput style={[styles.input, { flex: 1 }]} value={tmplEasy} onChangeText={setTmplEasy} keyboardType="number-pad" placeholder="easy s" placeholderTextColor="#5b6577" />
        </View>
        <View style={styles.chips}>
          {presetTemplates().map((p) => (
            <Pressable key={p.name} onPress={() => addPreset(p)} style={styles.chip}><Text style={styles.chipText}>+ {p.name}</Text></Pressable>
          ))}
        </View>
        {templates.map((t) => {
          const active = settings.activeWorkoutTemplateId === t.id;
          const totals = templateTotals(t);
          return (
            <View key={t.id} style={styles.placeRow}>
              <Pressable style={{ flex: 1 }} onPress={() => { tap(); update({ activeWorkoutTemplateId: active ? '' : t.id }); }}>
                <Text style={[styles.placeName, active && { color: settings.accent }]}>{active ? '✓ ' : ''}{t.name} · {templateLabel(t)}</Text>
                <Text style={styles.note}>{Math.round(totals.totalSec / 60)} min total</Text>
              </Pressable>
              <Pressable onPress={() => deleteTemplate(t.id)}><Text style={styles.placeDelete}>Remove</Text></Pressable>
            </View>
          );
        })}
        {templates.length === 0 && <Text style={styles.note}>No templates yet — add one or tap a preset.</Text>}
      </Section>

      <Section title="Interval workout">
        <Text style={styles.note}>Structured warmup → reps × (hard/easy) → cooldown, shown live on the gauge.</Text>
        <Toggle label="Enable workout HUD" value={settings.workoutEnabled} onChange={(v) => update({ workoutEnabled: v })} />
        <Text style={styles.note}>Reps</Text>
        <Chips
          options={[3, 4, 6, 8].map((r) => ({ key: String(r), label: `${r}` }))}
          value={String(settings.workoutReps)}
          onChange={(v) => update({ workoutReps: Number(v) })}
        />
        <Text style={styles.note}>Hard interval (sec)</Text>
        <Chips
          options={[30, 60, 120, 240].map((s) => ({ key: String(s), label: `${s}s` }))}
          value={String(settings.workoutHardSec)}
          onChange={(v) => update({ workoutHardSec: Number(v) })}
        />
        <Text style={styles.note}>Easy interval (sec)</Text>
        <Chips
          options={[30, 60, 90, 120].map((s) => ({ key: String(s), label: `${s}s` }))}
          value={String(settings.workoutEasySec)}
          onChange={(v) => update({ workoutEasySec: Number(v) })}
        />
      </Section>

      <Section title="Route matching">
        <Text style={styles.note}>How close trip endpoints must be to count as the same saved route.</Text>
        <Chips
          options={[75, 150, 300, 500].map((m) => ({ key: String(m), label: `${m}m` }))}
          value={String(settings.routeMatchRadiusM)}
          onChange={(v) => update({ routeMatchRadiusM: Number(v) })}
        />
      </Section>

      <Section title="Auto-lap radius">
        <Text style={styles.note}>Counts a lap each time you return near the start point.</Text>
        <Chips
          options={[20, 30, 50, 100].map((m) => ({ key: String(m), label: `${m}m` }))}
          value={String(settings.lapRadiusM)}
          onChange={(v) => update({ lapRadiusM: Number(v) })}
        />
      </Section>

      <Section title="Saved places">
        <Text style={styles.note}>Save destinations (work, gym…) for live ETA and commute detection.</Text>
        <View style={styles.placeAddRow}>
          <TextInput
            style={[styles.input, { flex: 1 }]}
            value={placeName}
            onChangeText={setPlaceName}
            placeholder="Place name"
            placeholderTextColor="#5b6577"
          />
          <Pressable style={[styles.action, { paddingHorizontal: 16 }]} onPress={addCurrentPlace}>
            <Text style={styles.actionText}>+ Here</Text>
          </Pressable>
        </View>
        {places.map((p) => (
          <View key={p.id} style={styles.placeRow}>
            <Text style={styles.placeName}>{p.name}</Text>
            <Pressable onPress={() => deletePlace(p.id)}><Text style={styles.placeDelete}>Remove</Text></Pressable>
          </View>
        ))}
        {places.length === 0 && <Text style={styles.note}>No saved places yet.</Text>}
        <Text style={styles.note}>"At a place" radius</Text>
        <Chips
          options={[75, 150, 300, 500].map((m) => ({ key: String(m), label: `${m}m` }))}
          value={String(settings.placeRadiusM)}
          onChange={(v) => update({ placeRadiusM: Number(v) })}
        />
      </Section>

      <Section title="Auto-stop idle timeout">
        <Chips
          options={AUTOSTOP_S.map((s) => ({ key: String(s), label: `${s}s` }))}
          value={String(settings.autoStopSec)}
          onChange={(v) => update({ autoStopSec: Number(v) })}
        />
        <Toggle label="Auto-resume on movement" value={settings.autoResume} onChange={(v) => update({ autoResume: v })} />
        <Toggle label="Auto-pause when stationary" value={settings.autoPause} onChange={(v) => update({ autoPause: v })} />
      </Section>

      <Section title="Safety">
        <Text style={styles.note}>Emergency contact — offered when a hard impact is detected (you confirm before sending).</Text>
        <TextInput
          style={styles.input}
          value={settings.emergencyContact}
          onChangeText={(t) => update({ emergencyContact: t })}
          placeholder="Phone number"
          placeholderTextColor="#5b6577"
          keyboardType="phone-pad"
        />
      </Section>

      <Section title="Trips & ML">
        <Toggle label="Auto start/stop trips" value={settings.autoTrip} onChange={(v) => update({ autoTrip: v })} />
        <Toggle label="Background tracking (screen off)" value={settings.backgroundTracking} onChange={(v) => update({ backgroundTracking: v })} />
        <Toggle label="Adaptive smoothing (uses mode)" value={settings.adaptiveSmoothing} onChange={(v) => update({ adaptiveSmoothing: v })} />
        <Toggle label="Hard-impact detection" value={settings.impactDetection} onChange={(v) => update({ impactDetection: v })} />
        <Toggle label="Show ML evaluation overlay" value={settings.showMlOverlay} onChange={(v) => update({ showMlOverlay: v })} />
      </Section>

      <Section title="Cloud backup">
        <Toggle label="Sync trips to cloud" value={settings.cloudSync} onChange={(v) => update({ cloudSync: v })} />
        <Pressable style={[styles.action, !isFirebaseConfigured && styles.actionDisabled]} disabled={!isFirebaseConfigured || syncing} onPress={restore}>
          {syncing ? <ActivityIndicator color="#5db4ff" /> : <Text style={styles.actionText}>Restore trips from cloud</Text>}
        </Pressable>
        {pendingCount > 0 && (
          <>
            <Text style={styles.note}>{pendingCount} trip(s) failed to sync and are queued.</Text>
            <Pressable style={[styles.action, !isFirebaseConfigured && styles.actionDisabled]} disabled={!isFirebaseConfigured || syncing} onPress={retryPending}>
              {syncing ? <ActivityIndicator color="#5db4ff" /> : <Text style={styles.actionText}>Retry pending sync ({pendingCount})</Text>}
            </Pressable>
          </>
        )}
        {!isFirebaseConfigured && <Text style={styles.note}>Add Firebase config to enable cloud backup.</Text>}
      </Section>

      <Section title="On-device models">
        <ModelsPanel />
      </Section>

      <Section title={`Daily distance goal (${settings.units === 'kmh' ? 'km' : 'mi'})`}>
        <Chips
          options={GOAL_KM.map((k) => ({
            key: String(k),
            label: k === 0 ? 'Off' : settings.units === 'kmh' ? `${k}` : `${Math.round(k * 0.621371)}`,
          }))}
          value={String(settings.dailyGoalKm)}
          onChange={(v) => update({ dailyGoalKm: Number(v) })}
        />
        <Toggle label="Notify when goal reached" value={settings.notifyGoal} onChange={(v) => update({ notifyGoal: v })} />
      </Section>

      <Section title={`Weekly distance goal (${settings.units === 'kmh' ? 'km' : 'mi'})`}>
        <Chips
          options={[0, 25, 50, 100, 150].map((k) => ({
            key: String(k),
            label: k === 0 ? 'Off' : settings.units === 'kmh' ? `${k}` : `${Math.round(k * 0.621371)}`,
          }))}
          value={String(settings.weeklyGoalKm)}
          onChange={(v) => update({ weeklyGoalKm: Number(v) })}
        />
      </Section>

      <Section title="GPS accuracy filter">
        <Text style={styles.note}>Ignore fixes worse than this radius (helps reject bad signal).</Text>
        <Chips
          options={[0, 10, 20, 50].map((m) => ({ key: String(m), label: m === 0 ? 'Off' : `${m}m` }))}
          value={String(settings.minGpsAccuracyM)}
          onChange={(v) => update({ minGpsAccuracyM: Number(v) })}
        />
      </Section>

      <Section title="Cycling FTP (watts)">
        <Text style={styles.note}>Functional threshold power enables power zones, intensity factor and TSS on bike/vehicle trips.</Text>
        <Chips
          options={[0, 150, 200, 250, 300].map((w) => ({ key: String(w), label: w === 0 ? 'Off' : `${w}` }))}
          value={String(settings.ftpWatts)}
          onChange={(v) => update({ ftpWatts: Number(v) })}
        />
      </Section>

      <Section title={`Yearly distance goal (${settings.units === 'kmh' ? 'km' : 'mi'})`}>
        <Chips
          options={[0, 1000, 2500, 5000, 10000].map((k) => ({
            key: String(k),
            label: k === 0 ? 'Off' : settings.units === 'kmh' ? `${k}` : `${Math.round(k * 0.621371)}`,
          }))}
          value={String(settings.yearlyGoalKm)}
          onChange={(v) => update({ yearlyGoalKm: Number(v) })}
        />
      </Section>

      <Section title="Inactivity reminder">
        <Text style={styles.note}>Nudge in Stats after this many days without a trip.</Text>
        <Chips
          options={[0, 2, 3, 7].map((d) => ({ key: String(d), label: d === 0 ? 'Off' : `${d}d` }))}
          value={String(settings.inactivityReminderDays)}
          onChange={(v) => update({ inactivityReminderDays: Number(v) })}
        />
      </Section>

      <Section title="Weekly active-minutes goal">
        <Text style={styles.note}>Active (walk/run/bike) minutes per week. WHO recommends 150.</Text>
        <Chips
          options={[0, 150, 300, 450].map((m) => ({ key: String(m), label: m === 0 ? 'Off' : `${m}` }))}
          value={String(settings.weeklyActiveMinGoal)}
          onChange={(v) => update({ weeklyActiveMinGoal: Number(v) })}
        />
      </Section>

      <Section title={`Vehicle range (${settings.units === 'kmh' ? 'km' : 'mi'} full tank/charge)`}>
        <Text style={styles.note}>Enables per-trip range-used estimates on vehicle trips.</Text>
        <Chips
          options={[0, 300, 500, 700].map((k) => ({
            key: String(k),
            label: k === 0 ? 'Off' : settings.units === 'kmh' ? `${k}` : `${Math.round(k * 0.621371)}`,
          }))}
          value={String(settings.tankRangeKm)}
          onChange={(v) => update({ tankRangeKm: Number(v) })}
        />
      </Section>

      <Section title="Age">
        <Text style={styles.note}>Used for fitness-age and heart-rate-zone estimates.</Text>
        <Chips
          options={[20, 30, 40, 50, 60].map((a) => ({ key: String(a), label: `${a}` }))}
          value={String(settings.userAge)}
          onChange={(v) => update({ userAge: Number(v) })}
        />
        <Text style={styles.note}>Resting heart rate (0 = use %HRmax for zones)</Text>
        <Chips
          options={[0, 50, 60, 70].map((h) => ({ key: String(h), label: h === 0 ? 'Off' : `${h}` }))}
          value={String(settings.restingHr)}
          onChange={(v) => update({ restingHr: Number(v) })}
        />
      </Section>

      <Section title="Body metrics log">
        <Text style={styles.note}>Log your weight over time to see trends and feed power/W·kg calcs.</Text>
        <View style={styles.placeAddRow}>
          <TextInput style={[styles.input, { flex: 1 }]} value={weightInput} onChangeText={setWeightInput} keyboardType="decimal-pad" placeholder="Weight (kg)" placeholderTextColor="#5b6577" />
          <Pressable style={[styles.action, { paddingHorizontal: 16 }]} onPress={logWeight}><Text style={styles.actionText}>Log</Text></Pressable>
        </View>
        <Text style={styles.note}>Height (cm) for BMI</Text>
        <Chips
          options={[0, 160, 170, 180, 190].map((h) => ({ key: String(h), label: h === 0 ? 'Off' : `${h}` }))}
          value={String(settings.heightCm)}
          onChange={(v) => update({ heightCm: Number(v) })}
        />
        {body.slice().sort((a, b) => b.t - a.t).slice(0, 5).map((e) => (
          <View key={e.t} style={styles.placeRow}>
            <Text style={styles.placeName}>{new Date(e.t).toLocaleDateString()} · {e.weightKg} kg</Text>
            <Pressable onPress={() => deleteBody(e.t)}><Text style={styles.placeDelete}>Remove</Text></Pressable>
          </View>
        ))}
        {body.length === 0 && <Text style={styles.note}>No entries yet.</Text>}
      </Section>

      <Section title="Body mass (kg)">
        <Text style={styles.note}>Used for power, energy and calorie estimates.</Text>
        <Chips
          options={[55, 65, 75, 85, 95].map((k) => ({ key: String(k), label: `${k}` }))}
          value={String(settings.riderMassKg)}
          onChange={(v) => update({ riderMassKg: Number(v) })}
        />
      </Section>

      <Section title={`${tr('settings.display')} · gauge metric`}>
        <Segmented
          options={[
            { key: 'none', label: 'None' },
            { key: 'tripDist', label: 'Trip' },
            { key: 'todayDist', label: 'Today' },
            { key: 'altitude', label: 'Alt' },
          ]}
          value={settings.secondaryMetric}
          onChange={(v) => update({ secondaryMetric: v as typeof settings.secondaryMetric })}
        />
      </Section>

      <Section title={tr('settings.display')}>
        <Toggle label="Compass / heading" value={settings.showCompass} onChange={(v) => update({ showCompass: v })} />
        <Toggle label="Knots (nautical) readout" value={settings.showKnots} onChange={(v) => update({ showKnots: v })} />
        <Toggle label="HUD mirror mode" value={settings.hudMirror} onChange={(v) => update({ hudMirror: v })} />
        <Toggle label="Keep screen awake" value={settings.keepAwake} onChange={(v) => update({ keepAwake: v })} />
        <Toggle label="AMOLED black background" value={settings.amoled} onChange={(v) => update({ amoled: v })} />
        <Toggle label="Battery saver (throttle when low)" value={settings.batterySaver} onChange={(v) => update({ batterySaver: v })} />
        <Toggle label="Large speed text" value={settings.largeText} onChange={(v) => update({ largeText: v })} />
        <Toggle label="High contrast" value={settings.highContrast} onChange={(v) => update({ highContrast: v })} />
        <Toggle label="Speed-coloured route maps" value={settings.speedColorRoute} onChange={(v) => update({ speedColorRoute: v })} />
        <Toggle label="Daylight brightness boost" value={settings.daylightBoost} onChange={(v) => update({ daylightBoost: v })} />
      </Section>

      <Section title="Fuel & cost (vehicle)">
        <Chips
          options={[6, 8, 10, 12].map((l) => ({ key: String(l), label: `${l} L/100km` }))}
          value={String(settings.fuelL100)}
          onChange={(v) => update({ fuelL100: Number(v) })}
        />
        <Text style={styles.note}>Fuel price per litre (0 = hide cost).</Text>
        <TextInput
          style={styles.input}
          value={String(settings.fuelPricePerL)}
          onChangeText={(t) => update({ fuelPricePerL: parseFloat(t) || 0 })}
          placeholder="e.g. 1.70"
          placeholderTextColor="#5b6577"
          keyboardType="decimal-pad"
        />
      </Section>

      <Section title="Vehicle maintenance">
        {(() => {
          const svc = vehicleServiceStatus(odoM, settings.serviceOdometerM, settings.serviceIntervalKm);
          const since = metresToDisplay(svc.sinceServiceM, settings.units);
          const remain = metresToDisplay(svc.remainingM, settings.units);
          return (
            <Text style={styles.note}>
              Since last service: {since.value.toFixed(0)} {since.unit}
              {settings.serviceIntervalKm > 0 && (svc.due ? '  ⚠️ Service due!' : `  ·  ${remain.value.toFixed(0)} ${remain.unit} to next`)}
            </Text>
          );
        })()}
        <Chips
          options={[0, 5000, 10000, 15000].map((k) => ({ key: String(k), label: k === 0 ? 'Off' : `${k / 1000}k km` }))}
          value={String(settings.serviceIntervalKm)}
          onChange={(v) => update({ serviceIntervalKm: Number(v) })}
        />
        <Pressable style={styles.action} onPress={() => { tap(); update({ serviceOdometerM: odoM }); Alert.alert('Marked serviced', 'Distance-since-service reset.'); }}>
          <Text style={styles.actionText}>Mark serviced now</Text>
        </Pressable>
      </Section>

      <Section title="Sensor calibration">
        <Text style={styles.note}>Place the phone flat and still, then calibrate to remove gyro drift and measure gravity.</Text>
        <Pressable style={styles.action} disabled={calibrating} onPress={calibrate}>
          {calibrating ? <ActivityIndicator color="#5db4ff" /> : <Text style={styles.actionText}>Calibrate sensors</Text>}
        </Pressable>
      </Section>

      <Section title="Sensor diagnostics (live)">
        <Toggle label="Show live sensor values" value={showDiag} onChange={setShowDiag} />
        {showDiag && <SensorDiagnostics />}
      </Section>

      <Section title={`Recently deleted${trash.length ? ` (${trash.length})` : ''}`}>
        <Text style={styles.note}>Deleted trips are recoverable here until auto-purged.</Text>
        <Chips
          options={[7, 30, 90].map((d) => ({ key: String(d), label: `${d} days` }))}
          value={String(settings.trashRetentionDays)}
          onChange={(v) => update({ trashRetentionDays: Number(v) })}
        />
        {sortByDeleted(trash).slice(0, 10).map((e) => (
          <View key={e.trip.id} style={styles.placeRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.placeName}>{e.trip.name || new Date(e.trip.startedUtc).toLocaleDateString()}</Text>
              <Text style={styles.note}>{(e.trip.distanceM / 1000).toFixed(1)} km · purges in {daysUntilPurge(e, settings.trashRetentionDays)}d</Text>
            </View>
            <Pressable onPress={() => restoreTrash(e.trip.id)}><Text style={styles.actionText}>Restore</Text></Pressable>
            <Pressable onPress={() => purgeTrash(e.trip.id)} style={{ marginLeft: 12 }}><Text style={styles.placeDelete}>Delete</Text></Pressable>
          </View>
        ))}
        {trash.length === 0 && <Text style={styles.note}>Trash is empty.</Text>}
        {trash.length > 0 && (
          <Pressable style={[styles.action, styles.danger]} onPress={clearTrash}><Text style={styles.dangerText}>Empty trash ({trashSummary(trash).count})</Text></Pressable>
        )}
      </Section>

      <Section title={tr('settings.data')}>
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <Pressable style={[styles.action, { flex: 1 }]} onPress={exportSettings}><Text style={styles.actionText}>Export settings</Text></Pressable>
          <Pressable style={[styles.action, { flex: 1 }]} onPress={importSettings}><Text style={styles.actionText}>Import settings</Text></Pressable>
        </View>
        <Text style={styles.note}>Full app-data backup includes places, gear, goals, plans, routes, profiles, body log, collections & templates (trips have their own backup in Stats).</Text>
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <Pressable style={[styles.action, { flex: 1 }]} onPress={backupAppData}><Text style={styles.actionText}>Back up app data</Text></Pressable>
          <Pressable style={[styles.action, { flex: 1 }]} onPress={restoreAppData}><Text style={styles.actionText}>Restore app data</Text></Pressable>
        </View>
        <Pressable style={[styles.action, styles.danger]} onPress={clearData}>
          <Text style={styles.dangerText}>Clear all trips</Text>
        </Pressable>
      </Section>
    </ScrollView>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  const { query, toggle, register, isCollapsed } = useSettingsUi();
  React.useEffect(() => { register(title); }, [title, register]);
  if (query.trim() && !matchesAllTerms(title, query)) return null;
  const folded = isCollapsed(title) && !query.trim();
  return (
    <View style={styles.section}>
      <Pressable onPress={() => { tap(); toggle(title); }} style={styles.sectionHeaderRow}>
        <Text style={styles.sectionTitle}>{title}</Text>
        <Text style={styles.sectionChevron}>{folded ? '▸' : '▾'}</Text>
      </Pressable>
      {!folded && children}
    </View>
  );
}

function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <View style={styles.toggleRow}>
      <Text style={styles.toggleLabel}>{label}</Text>
      <Switch value={value} onValueChange={onChange} trackColor={{ true: '#5db4ff' }} accessibilityLabel={label} />
    </View>
  );
}

function Segmented({
  options,
  value,
  onChange,
}: {
  options: { key: string; label: string }[];
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <View style={styles.segmented}>
      {options.map((o) => (
        <Pressable
          key={o.key}
          onPress={() => {
            tap();
            onChange(o.key);
          }}
          style={[styles.segment, value === o.key && styles.segmentOn]}
        >
          <Text style={[styles.segmentText, value === o.key && styles.segmentTextOn]}>{o.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

function Chips({
  options,
  value,
  onChange,
}: {
  options: { key: string; label: string }[];
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <View style={styles.chips}>
      {options.map((o) => (
        <Pressable
          key={o.key}
          onPress={() => {
            tap();
            onChange(o.key);
          }}
          accessibilityRole="button"
          accessibilityState={{ selected: value === o.key }}
          accessibilityLabel={o.label}
          style={[styles.chip, value === o.key && styles.chipOn]}
        >
          <Text style={[styles.chipText, value === o.key && styles.chipTextOn]}>{o.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { padding: 20, gap: 22 },
  h1: { color: '#fff', fontSize: 24, fontWeight: '800' },
  section: { gap: 10 },
  sectionTitle: { color: '#9aa5b8', fontSize: 13, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5 },
  sectionHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sectionChevron: { color: '#5b6577', fontSize: 14 },
  settingsSearchRow: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  segmented: { flexDirection: 'row', backgroundColor: '#0b0f1a', borderRadius: 12, padding: 4 },
  segment: { flex: 1, paddingVertical: 10, alignItems: 'center', borderRadius: 9 },
  segmentOn: { backgroundColor: '#5db4ff' },
  segmentText: { color: '#9aa5b8', fontWeight: '700' },
  segmentTextOn: { color: '#06080f' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: 1, borderColor: '#2a3346', borderRadius: 999, paddingHorizontal: 16, paddingVertical: 9 },
  chipOn: { backgroundColor: '#5db4ff', borderColor: '#5db4ff' },
  chipText: { color: '#9aa5b8', fontWeight: '700' },
  chipTextOn: { color: '#06080f' },
  accents: { flexDirection: 'row', gap: 12 },
  swatch: { width: 36, height: 36, borderRadius: 18, borderWidth: 3, borderColor: 'transparent' },
  swatchOn: { borderColor: '#fff' },
  toggleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  toggleLabel: { color: '#cfd6e4', fontSize: 15, flex: 1, paddingRight: 12 },
  action: { backgroundColor: '#0b0f1a', borderRadius: 12, paddingVertical: 14, alignItems: 'center', borderWidth: 1, borderColor: '#2a3346' },
  actionDisabled: { opacity: 0.5 },
  actionText: { color: '#5db4ff', fontWeight: '700' },
  danger: { borderColor: '#ff6b6b' },
  dangerText: { color: '#ff6b6b', fontWeight: '700' },
  note: { color: '#5b6577', fontSize: 12, lineHeight: 17 },
  placeAddRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  placeRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#1b2233' },
  placeName: { color: '#cfd6e4', fontSize: 15, fontWeight: '600' },
  placeDelete: { color: '#ff6b6b', fontSize: 13, fontWeight: '600' },
  input: { backgroundColor: '#0b0f1a', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, color: '#fff', borderWidth: 1, borderColor: '#1b2233' },
});
