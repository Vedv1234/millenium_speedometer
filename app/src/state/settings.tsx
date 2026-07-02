import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * App-wide, persisted user settings (feature 3). Provided at the root and consumed via
 * useSettings(). Defaults are sensible so the app works before anything is changed.
 */
export interface Settings {
  units: 'kmh' | 'mph';
  gaugeMaxKmh: number;
  speedLimitKmh: number; // 0 = alerts off
  alertsEnabled: boolean;
  accent: string;
  showMlOverlay: boolean;
  autoTrip: boolean; // auto start/stop trips on movement
  backgroundTracking: boolean; // keep recording with screen off (feature 1)
  hudMirror: boolean; // mirror gauge for windshield HUD (feature 2)
  keepAwake: boolean; // keep screen on while on the speedometer (feature 2)
  showCompass: boolean; // heading indicator (feature 3)
  // --- round 3 ---
  cloudSync: boolean; // back up trips to Firestore (feature 1)
  voiceEnabled: boolean; // spoken speed read-outs (feature 2)
  voiceIntervalSec: number; // 0 = only alerts, else announce every N seconds
  voiceAlerts: boolean; // speak over-limit warnings (feature 2)
  impactDetection: boolean; // hard-impact / incident detection (feature 3)
  adaptiveSmoothing: boolean; // HAR-mode-gated Kalman tuning + clamps (feature 5)
  signRecognitionEnabled: boolean; // round 79: camera speed-limit-sign recognition
  overspeedSignAlert: boolean; // round 79: warn when exceeding the detected posted limit
  overspeedTolerancePct: number; // round 79: % over the limit before warning (0.05 = 5%)
  showDetectionBoxes: boolean; // round 80: draw the sign-detector bounding-box overlay
  laneAssistEnabled: boolean; // round 81: camera lane segmentation + departure warning
  forwardCollisionEnabled: boolean; // round 82: monocular depth + following-distance warning
  visualOdometryEnabled: boolean; // round 83: camera optical-flow ego-speed + GPS-dropout bridging
  driverMonitorEnabled: boolean; // round 84: front-camera drowsiness / distraction monitoring
  sceneUnderstandingEnabled: boolean; // round 85: weather/road-condition scene + safe-speed advice
  trafficLightEnabled: boolean; // round 86: traffic-light state + dilemma-zone / red-light warning
  unifiedRiskHudEnabled: boolean; // round 87: fused driving-risk meter + single arbitrated alert
  gaugeStyle: 'arc' | 'analog' | 'digital'; // gauge display style (feature 6)
  // --- round 4 ---
  dailyGoalKm: number; // distance goal in km (0 = off) (feature 9)
  amoled: boolean; // pure-black background for OLED battery saving (feature 15)
  batterySaver: boolean; // throttle sensors when battery low (feature 12)
  // --- round 5 ---
  perModeLimits: boolean; // derive the speed limit from the detected mode (feature 10)
  notifyGoal: boolean; // local notification when the daily goal is reached (feature 15')
  // --- round 6 ---
  voiceMilestones: boolean; // announce each km/mi (feature 1)
  homeLat: number | null; // saved home for privacy zones + ETA (features 4, 9)
  homeLon: number | null;
  privacyRadiusM: number; // 0 = off (feature 4)
  showEtaHome: boolean; // show straight-line ETA to home (feature 9)
  autoStopSec: number; // auto-stop idle timeout in seconds (feature 12)
  autoResume: boolean; // auto-resume a paused trip on movement (feature 11)
  emergencyContact: string; // phone number for impact safety prompt (feature 10')
  largeText: boolean; // accessibility (feature 15)
  highContrast: boolean; // accessibility (feature 15)
  smoothing: 'auto' | 'low' | 'med' | 'high'; // manual smoothing strength (feature 16)
  // --- round 7 ---
  locale: string; // i18n locale (feature 1)
  theme: 'midnight' | 'slate' | 'carbon' | 'light'; // colour palette (feature 2)
  autoTheme: boolean; // switch light/dark by solar time (feature 3)
  gaugeAmberPct: number; // fraction of gauge max where the dial turns amber (feature 12)
  gaugeRedPct: number; // fraction where it turns red (feature 12)
  virtualPacerKmh: number; // target avg speed for the virtual pacer, 0 = off (feature 7)
  autoGaugeMax: boolean; // auto-pick gauge maximum from recent top speed (feature 16)
  // --- round 8 ---
  fuelPricePerL: number; // currency per litre, 0 = off (feature 3)
  fuelL100: number; // assumed L/100km for fuel/cost estimates (feature 3)
  autoPause: boolean; // auto-pause a trip when stationary (feature 11)
  speedColorRoute: boolean; // colour route polylines by speed (feature 13)
  daylightBoost: boolean; // max screen brightness while on the speedometer (feature 14)
  serviceOdometerM: number; // lifetime odometer reading at last service (feature 15)
  serviceIntervalKm: number; // maintenance interval, 0 = off (feature 15)
  // --- round 9 ---
  weeklyGoalKm: number; // weekly distance goal, 0 = off (feature 13)
  minGpsAccuracyM: number; // reject fixes worse than this many metres, 0 = off (feature 14)
  // --- round 10 ---
  secondaryMetric: 'none' | 'tripDist' | 'altitude' | 'todayDist'; // extra gauge readout (feature 12)
  // --- round 15 ---
  ftpWatts: number; // functional threshold power for power zones / IF / TSS, 0 = off (feature 13)
  // --- round 16 ---
  riderMassKg: number; // body (+gear) mass for power/energy/calorie calcs (feature 13)
  // --- round 17 ---
  yearlyGoalKm: number; // annual distance goal, 0 = off (feature 3)
  // --- round 18 ---
  tankRangeKm: number; // full tank/charge range for vehicle range estimates, 0 = off (feature 7)
  // --- round 19 ---
  weeklyActiveMinGoal: number; // weekly active-minutes goal (WHO default 150), 0 = off (feature 14)
  // --- round 20 ---
  inactivityReminderDays: number; // nudge after N days without a trip, 0 = off (feature 13)
  showKnots: boolean; // show a nautical-speed (knots) readout on the gauge (feature 12)
  // --- round 21 ---
  userAge: number; // age for fitness-age estimate (feature 13)
  // --- round 22 ---
  placeRadiusM: number; // how close (m) counts as "at" a saved place (feature 16)
  // --- round 26 ---
  reactionTimeSec: number; // driver reaction time for stopping-distance calc (feature 9)
  breakReminderMin: number; // suggest a break after this many minutes driving, 0 = off (feature 10)
  showStoppingDistance: boolean; // live stopping/following distance on the gauge (feature 11)
  // --- round 27 ---
  density: 'comfortable' | 'compact'; // list/card spacing density (feature 9)
  // --- round 28 ---
  lapRadiusM: number; // auto-lap detection radius around the start point (feature 10)
  workoutEnabled: boolean; // show the structured interval-workout HUD on the gauge (feature 12)
  workoutReps: number;
  workoutHardSec: number;
  workoutEasySec: number;
  // --- round 29 ---
  ghostEnabled: boolean; // race a steady "ghost" at the virtual-pacer speed (feature 11)
  restingHr: number; // resting heart rate for Karvonen HR zones, 0 = use %HRmax (feature 12)
  // --- round 30 ---
  preferPaceForRunWalk: boolean; // show pace (min/km) instead of speed for walk/run (feature 14)
  // --- round 32 ---
  hiddenTiles: string[]; // optional live gauge tiles the user has hidden (feature 8)
  // --- round 33 ---
  colorBlindMode: 'none' | 'deuteranopia' | 'protanopia' | 'tritanopia'; // accessible palettes (feature 8)
  fontScale: number; // multiplier for the large speed readout (feature 9)
  // --- round 34 ---
  appLockEnabled: boolean; // require a PIN to open the app (feature 8)
  pinHash: string; // hashed PIN, '' = not set (feature 8)
  retentionMaxAgeDays: number; // auto-prune trips older than this, 0 = off (feature 9)
  retentionMaxCount: number; // keep at most this many trips, 0 = off (feature 9)
  // --- round 35 ---
  dailyReminderEnabled: boolean; // schedule a daily "get moving" reminder (feature 7)
  dailyReminderHour: number; // local hour for the reminder (feature 8)
  // --- round 36 ---
  voiceSplitPace: boolean; // include pace (and goal cues) in the per-km voice splits (feature 7)
  voiceWorkoutCues: boolean; // speak workout segment changes (feature 8)
  voiceSummary: boolean; // speak an end-of-trip recap (feature 9)
  // --- round 37 ---
  routeMatchRadiusM: number; // endpoint tolerance for matching trips to a saved route (feature 8)
  // --- round 41 ---
  showReadiness: boolean; // show a readiness hint on the speedometer before a trip (feature 13)
  // --- round 43 ---
  showWaypointButtons: boolean; // show the mark-spot buttons during a trip (feature 16)
  // --- round 45 ---
  heightCm: number; // height for BMI, 0 = unset (feature 10)
  // --- round 46 ---
  mapProvider: 'osm' | 'google' | 'apple'; // preferred maps app for route links (feature 13)
  // --- round 47 ---
  feedLength: number; // how many activity-feed items to show (feature 15)
  // --- round 48 ---
  showOnThisDay: boolean; // show an on-this-day / anniversary hint on the speedometer (feature 15)
  // --- round 49 ---
  showRecommendations: boolean; // show the recommendations card/hint (feature 14)
  // --- round 51 ---
  activeWorkoutTemplateId: string; // selected workout template for the live HUD, '' = use simple settings (feature 8)
  // --- round 58 ---
  showDaylight: boolean; // show a daylight-remaining hint on the speedometer (feature 8)
  // --- round 62 ---
  trashRetentionDays: number; // keep deleted trips this long before auto-purge (feature 8)
  // --- round 63 ---
  activeCourseId: string; // course to follow on the speedometer, '' = none (feature 10)
  // --- round 64 ---
  courseGhostEnabled: boolean; // race the active course's recorded pace (feature 7)
  // --- round 66 ---
  courseTurnCues: boolean; // show & speak upcoming turns while following a course (feature 8)
  // --- round 68 ---
  fuelRemindersEnabled: boolean; // timed drink/eat cues during a trip (feature 7)
  drinkIntervalMin: number; // minutes between drink cues (feature 8)
  eatIntervalMin: number; // minutes between eat cues (feature 9)
  // --- round 74 ---
  weeklyRecapEnabled: boolean; // schedule a weekly recap notification (feature 5)
  weeklyRecapDay: number; // 0=Sun..6=Sat (feature 6)
  weeklyRecapHour: number; // local hour (feature 7)
}

const DEFAULTS: Settings = {
  units: 'kmh',
  gaugeMaxKmh: 180,
  speedLimitKmh: 0,
  alertsEnabled: true,
  accent: '#5db4ff',
  showMlOverlay: false,
  autoTrip: true,
  backgroundTracking: false,
  hudMirror: false,
  keepAwake: true,
  showCompass: true,
  cloudSync: false,
  voiceEnabled: false,
  voiceIntervalSec: 0,
  voiceAlerts: true,
  impactDetection: true,
  adaptiveSmoothing: true,
  signRecognitionEnabled: false, // requires the camera dev-build + a trained signs.tflite
  overspeedSignAlert: true,
  overspeedTolerancePct: 0.05,
  showDetectionBoxes: false, // requires the camera dev-build + a trained signs_det.tflite
  laneAssistEnabled: false, // requires the camera dev-build + a trained lanes_seg.tflite
  forwardCollisionEnabled: false, // requires the camera dev-build + a trained depth.tflite
  visualOdometryEnabled: false, // requires the camera dev-build; LK baseline works without a model
  driverMonitorEnabled: false, // requires the front-camera dev-build + a trained face_landmarks.tflite
  sceneUnderstandingEnabled: false, // heuristic works without a model; scene.tflite upgrades it
  trafficLightEnabled: false, // HSV classifier works without a model; traffic_light.tflite upgrades it
  unifiedRiskHudEnabled: true, // pure fusion of existing signals — no model needed
  gaugeStyle: 'arc',
  dailyGoalKm: 0,
  amoled: false,
  batterySaver: true,
  perModeLimits: false,
  notifyGoal: false,
  voiceMilestones: false,
  homeLat: null,
  homeLon: null,
  privacyRadiusM: 0,
  showEtaHome: true,
  autoStopSec: 90,
  autoResume: true,
  emergencyContact: '',
  largeText: false,
  highContrast: false,
  smoothing: 'auto',
  locale: 'en',
  theme: 'midnight',
  autoTheme: false,
  gaugeAmberPct: 0.75,
  gaugeRedPct: 0.9,
  virtualPacerKmh: 0,
  autoGaugeMax: false,
  fuelPricePerL: 0,
  fuelL100: 8,
  autoPause: false,
  speedColorRoute: true,
  daylightBoost: false,
  serviceOdometerM: 0,
  serviceIntervalKm: 0,
  weeklyGoalKm: 0,
  minGpsAccuracyM: 0,
  secondaryMetric: 'none',
  ftpWatts: 0,
  riderMassKg: 75,
  yearlyGoalKm: 0,
  tankRangeKm: 0,
  weeklyActiveMinGoal: 150,
  inactivityReminderDays: 3,
  showKnots: false,
  userAge: 30,
  placeRadiusM: 150,
  reactionTimeSec: 1.0,
  breakReminderMin: 120,
  showStoppingDistance: false,
  density: 'comfortable',
  lapRadiusM: 30,
  workoutEnabled: false,
  workoutReps: 4,
  workoutHardSec: 120,
  workoutEasySec: 60,
  ghostEnabled: false,
  restingHr: 0,
  preferPaceForRunWalk: true,
  hiddenTiles: [],
  colorBlindMode: 'none',
  fontScale: 1,
  appLockEnabled: false,
  pinHash: '',
  retentionMaxAgeDays: 0,
  retentionMaxCount: 0,
  dailyReminderEnabled: false,
  dailyReminderHour: 18,
  voiceSplitPace: false,
  voiceWorkoutCues: false,
  voiceSummary: false,
  routeMatchRadiusM: 150,
  showReadiness: false,
  showWaypointButtons: true,
  heightCm: 0,
  mapProvider: 'osm',
  feedLength: 25,
  showOnThisDay: true,
  showRecommendations: true,
  activeWorkoutTemplateId: '',
  showDaylight: true,
  trashRetentionDays: 30,
  activeCourseId: '',
  courseGhostEnabled: true,
  courseTurnCues: true,
  fuelRemindersEnabled: false,
  drinkIntervalMin: 20,
  eatIntervalMin: 45,
  weeklyRecapEnabled: false,
  weeklyRecapDay: 0,
  weeklyRecapHour: 18,
};

const KEY = 'settings:v1';

interface Ctx {
  settings: Settings;
  update: (patch: Partial<Settings>) => void;
  ready: boolean;
}

const SettingsContext = createContext<Ctx | null>(null);

export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<Settings>(DEFAULTS);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(KEY).then((raw) => {
      if (raw) setSettings({ ...DEFAULTS, ...JSON.parse(raw) });
      setReady(true);
    });
  }, []);

  const value = useMemo<Ctx>(
    () => ({
      settings,
      ready,
      update: (patch) =>
        setSettings((prev) => {
          const next = { ...prev, ...patch };
          AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {});
          return next;
        }),
    }),
    [settings, ready]
  );

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings(): Ctx {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error('useSettings must be used within SettingsProvider');
  return ctx;
}
