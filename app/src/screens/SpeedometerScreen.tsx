import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, StyleSheet, ActivityIndicator, Pressable, AppState, Alert, Linking } from 'react-native';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import * as Brightness from 'expo-brightness';
import { SpeedGauge } from '../components/SpeedGauge';
import { MlOverlay } from '../components/MlOverlay';
import { SpeedLimitBanner } from '../components/SpeedLimitBanner';
import { useSignRecognition } from '../vision/useSignRecognition';
import { evaluateOverspeed } from '../vision/speedLimit';
import { DrivingRiskHud } from '../components/DrivingRiskHud';
import { useDrivingIntelligence } from '../perception/useDrivingIntelligence';
import { overspeedRatio, hazardsFromWorld } from '../perception/hazardInputs';
import { CompassNeedle } from '../components/CompassNeedle';
import { GForceMeter } from '../components/GForceMeter';
import { SignalBars } from '../components/SignalBars';
import { useLocation } from '../sensors/useLocation';
import { useImu } from '../sensors/useImu';
import { useMagnetometer } from '../sensors/useMagnetometer';
import { useBattery, shouldThrottle } from '../sensors/useBattery';
import { Models } from '../ml/tflite';
import { SpeedEstimator } from '../fusion/speedEstimator';
import { SpeedEstimate, TransportMode, MODES } from '../types';
import { syncModels, syncVisionModels } from '../firebase/modelSync';
import { TripEngine } from '../trip/tripEngine';
import { saveTrip } from '../storage/trips';
import { useSettings } from '../state/settings';
import * as Location from 'expo-location';
import { overspeedBuzz, tap } from '../utils/haptics';
import { metresToDisplay, mpsToDisplay, altitudeToDisplay } from '../trip/geo';
import { announceSpeed, announceOverLimit, speak } from '../utils/speech';
import { uploadTripToCloud } from '../firebase/trips';
import { markTripPending } from '../storage/pendingUploads';
import { effectiveLimitMps } from '../trip/speedLimits';
import { listTrips } from '../storage/trips';
import { distanceToday } from '../stats/records';
import { notifyGoalReached } from '../utils/notify';
import { usePedometer } from '../sensors/usePedometer';
import { MilestoneTracker } from '../trip/milestones';
import { overspeedTier, TIER_COLOR } from '../trip/overspeedTier';
import { etaTo, formatEta } from '../trip/eta';
import { saveActiveSnapshot, loadActiveSnapshot, clearActiveSnapshot } from '../storage/activeTrip';
import { IntervalTimer } from '../components/IntervalTimer';
import { pacerStatus } from '../trip/pacer';
import { suggestGaugeMaxKmh } from '../trip/gaugeMax';
import { personalBests } from '../stats/records';
import { strideLengthM } from '../stats/stride';
import { etaClock } from '../utils/etaClock';
import { kcalPerMin } from '../stats/training';
import { distanceToNextMilestone } from '../stats/progress';
import { speedTrend, trendArrow, SpeedTrend } from '../stats/live';
import { mpsToKnots } from '../stats/knots';
import { projectArrival } from '../stats/finishProjection';
import { listPlaces, SavedPlace } from '../storage/places';
import { distanceToPlaceM } from '../places/proximity';
import { pacingAdvice } from '../stats/pacingCoach';
import { stoppingDistanceM, safeFollowingDistanceM } from '../safety/stoppingDistance';
import { drivingBreakDue } from '../safety/breakReminder';
import { buildIntervalWorkout, currentWorkoutSegment } from '../workout/builder';
import { listTemplates } from '../storage/workoutTemplates';
import { WorkoutTemplate, templateToWorkout } from '../workout/templates';
import { ghostGap } from '../coach/ghost';
import { instantGradePct, gradeLabel, climbRateMPerHour } from '../live/grade';
import { relativeBearingDeg, compass16, turnHint } from '../live/bearing';
import { lastDistanceOfMode, vsLastOfMode } from '../stats/sessionCompare';
import { tileVisible } from '../stats/tilePrefs';
import { bearingDeg } from '../trip/geo';
import { dailyGoalNudge } from '../notify/nudges';
import { kmSplitCue, workoutSegmentCue, halfwayCue, goalReachedCue, tripStartCue, summaryCue } from '../voice/cues';
import { readinessScore, readinessAdvice } from '../load/readiness';
import { listPlanned } from '../storage/plannedWorkouts';
import { todaysPlanned, PlannedWorkout } from '../plan/scheduled';
import { onThisDay, membershipAnniversary } from '../history/onThisDay';
import { daylightRemainingMin, enoughDaylightFor, formatHm } from '../sun/times';
import { listCourses, SavedCourse } from '../storage/courses';
import { courseStatus } from '../course/follow';
import { courseGhostGap, projectedCourseFinishSec, courseRecordedSec, formatGap } from '../course/ghost';
import { nextSplitTargetSec } from '../course/splits';
import { detectTurns, upcomingTurn, turnArrow, turnInstruction } from '../course/turns';
import { startGuidance } from '../course/start';
import { cueDue, cuesElapsed, minutesToNextCue } from '../fuel/reminders';
import { updateRecordBookForTrip } from '../storage/recordBook';
import { recordLabel } from '../records/book';
import { topRecommendations } from '../recommend/engine';
import { WAYPOINT_KINDS } from '../types';
import { waypointIcon } from '../stats/waypoints';
import { t } from '../i18n/strings';
import {
  startBackgroundTracking,
  stopBackgroundTracking,
  drainBackgroundFixes,
} from '../trip/backgroundTracking';

export function SpeedometerScreen() {
  const { settings, update } = useSettings();
  const battery = useBattery();
  const throttle = shouldThrottle(battery, settings.batterySaver); // feature 12
  const { fix, permission, error, retry: retryLocation } = useLocation(throttle ? 2000 : 500, settings.minGpsAccuracyM);
  const { bufferRef } = useImu();
  const magHeading = useMagnetometer(settings.showCompass); // feature 14
  const { limit: signLimit } = useSignRecognition(settings.signRecognitionEnabled); // round 79
  const drivingIntel = useDrivingIntelligence(settings.unifiedRiskHudEnabled); // round 87 / integration
  const overLimitSpokenRef = useRef(false); // round 79: debounce the spoken over-limit cue
  const models = useMemo(() => new Models(), []);
  const estimatorRef = useRef<SpeedEstimator | null>(null);
  const tripRef = useRef(new TripEngine());
  const [modelVersion, setModelVersion] = useState('bundled');
  const [tripActive, setTripActive] = useState(false);
  const [paused, setPaused] = useState(false); // feature 10
  const [modeOverride, setModeOverride] = useState<TransportMode | null>(null); // feature 11
  const [gforce, setGforce] = useState({ ax: 0, ay: 0 }); // feature 6
  const lastImpactMs = useRef(0);
  const milestoneRef = useRef<MilestoneTracker | null>(null); // feature 1
  const lastSnapMs = useRef(0); // feature 13
  const speedHistRef = useRef<number[]>([]); // round 18: live speed-trend buffer
  const [trend, setTrend] = useState<SpeedTrend>('steady');
  const [places, setPlaces] = useState<SavedPlace[]>([]); // round 22: saved destinations
  const [destIdx, setDestIdx] = useState(0); // selected destination (cycles through places)
  const fixHistRef = useRef<{ t: number; lat: number; lon: number; alt: number | null }[]>([]); // round 32: live grade/VAM
  // Round 36: voice-cue dedupe trackers (reset each trip).
  const lastSegRef = useRef(-1);
  const halfwaySpokenRef = useRef(false);
  const goalSpokenRef = useRef(false);
  const [lastModeDistM, setLastModeDistM] = useState(0); // round 32: distance of last trip of current mode
  const [todaysPlan, setTodaysPlan] = useState<PlannedWorkout[]>([]); // round 42
  const [activeTemplate, setActiveTemplate] = useState<WorkoutTemplate | null>(null); // round 51
  const [activeCourse, setActiveCourse] = useState<SavedCourse | null>(null); // round 63
  const lastTurnAnnouncedRef = useRef(-1); // round 66: dedupe spoken turn cues
  const drinkFiredRef = useRef(0); // round 68: fueling cue counts
  const eatFiredRef = useRef(0);
  const tickMs = throttle ? 400 : 150;
  const [tripLive, setTripLive] = useState(tripRef.current.live);
  const [estimate, setEstimate] = useState<SpeedEstimate>({
    speedMps: 0,
    source: 'idle',
    mode: 'still',
    modeConfidence: 0,
    gpsAgeMs: Infinity,
    rawGpsMps: null,
    kalmanMps: 0,
    mlMps: null,
  });
  const pedestrian = estimate.mode === 'walk' || estimate.mode === 'run';
  const { cadence, available: pedoAvailable } = usePedometer(pedestrian); // feature 2
  const [ambient, setAmbient] = useState(false); // feature 14
  const [showIntervals, setShowIntervals] = useState(false); // feature 8
  const [todayM, setTodayM] = useState(0); // for secondary 'today' metric (round 10)
  const [odoM, setOdoM] = useState(0); // lifetime odometer for milestone countdown (round 11)

  const summariesRef = useRef<import('../storage/trips').TripSummary[]>([]);
  useEffect(() => {
    listTrips().then((t) => {
      setTodayM(distanceToday(t));
      setOdoM(t.reduce((s, x) => s + x.distanceM, 0));
      summariesRef.current = t;
      setLastModeDistM(lastDistanceOfMode(t, estimate.mode));
    });
    listPlaces().then(setPlaces);
    listPlanned().then((p) => setTodaysPlan(todaysPlanned(p)));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Resolve the active workout template for the live HUD (round 51).
  useEffect(() => {
    if (!settings.activeWorkoutTemplateId) { setActiveTemplate(null); return; }
    listTemplates().then((ts) => setActiveTemplate(ts.find((t) => t.id === settings.activeWorkoutTemplateId) ?? null));
  }, [settings.activeWorkoutTemplateId]);

  // Resolve the active course to follow (round 63).
  useEffect(() => {
    if (!settings.activeCourseId) { setActiveCourse(null); return; }
    listCourses().then((cs) => setActiveCourse(cs.find((c) => c.id === settings.activeCourseId) ?? null));
  }, [settings.activeCourseId]);

  // Precompute the active course's turns once (round 66).
  const courseTurns = useMemo(() => (activeCourse ? detectTurns(activeCourse.route) : []), [activeCourse]);

  // Recompute "vs last <mode>" when the detected mode changes (round 32).
  useEffect(() => {
    setLastModeDistM(lastDistanceOfMode(summariesRef.current, estimate.mode));
  }, [estimate.mode]);

  // Auto-pick gauge maximum from recent top speed (feature 16).
  useEffect(() => {
    if (!settings.autoGaugeMax) return;
    listTrips().then((trips) => {
      const topKmh = personalBests(trips).topSpeedMps * 3.6;
      if (topKmh > 0) {
        const suggested = suggestGaugeMaxKmh(topKmh);
        if (suggested !== settings.gaugeMaxKmh) update({ gaugeMaxKmh: suggested });
      }
    });
  }, [settings.autoGaugeMax]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    let active = true;
    (async () => {
      const synced = await syncModels();
      await models.load(synced?.harUri, synced?.speedUri);
      // Deliver any retrained vision models into the URI registry (the wrappers pick them up).
      syncVisionModels().catch(() => {});
      if (!active) return;
      const est = new SpeedEstimator(models);
      est.setAdaptive(settings.adaptiveSmoothing);
      estimatorRef.current = est;
      setModelVersion(synced?.version ?? 'bundled');
    })();
    return () => {
      active = false;
    };
  }, [models]); // eslint-disable-line react-hooks/exhaustive-deps

  // Keep the estimator's adaptive-smoothing flag in sync with the setting (feature 5).
  useEffect(() => {
    estimatorRef.current?.setAdaptive(settings.adaptiveSmoothing);
  }, [settings.adaptiveSmoothing]);

  // Push the manual mode override into the estimator (feature 11).
  useEffect(() => {
    estimatorRef.current?.setModeOverride(modeOverride);
  }, [modeOverride]);

  // Round 79: spoken warning when exceeding the detected posted speed limit. Debounced so
  // it announces once per crossing, re-arming when back within the limit.
  useEffect(() => {
    if (!settings.signRecognitionEnabled || !settings.overspeedSignAlert || signLimit == null) {
      overLimitSpokenRef.current = false;
      return;
    }
    const { over, severity, speedDisplay } = evaluateOverspeed(
      estimate.speedMps, signLimit, settings.units, settings.overspeedTolerancePct, settings.overspeedTolerancePct + 0.1
    );
    if (over && !overLimitSpokenRef.current) {
      if (settings.voiceAlerts) announceOverLimit(Date.now(), speedDisplay, settings.units);
      overLimitSpokenRef.current = true;
    } else if (!over && severity === 'ok') {
      overLimitSpokenRef.current = false;
    }
  }, [signLimit, estimate.speedMps, settings.signRecognitionEnabled, settings.overspeedSignAlert, settings.voiceAlerts, settings.overspeedTolerancePct, settings.units]);

  // Unified driving-risk fusion (round 87 / integration): feed the overspeed hazard (vs the posted
  // limit, when known) into the shared world state and surface the single arbitrated alert.
  useEffect(() => {
    if (!settings.unifiedRiskHudEnabled) return;
    const now = Date.now();
    drivingIntel.ingest('overspeed', { ratio: overspeedRatio(estimate.speedMps, signLimit) }, 0.9, now);
    drivingIntel.evaluate(hazardsFromWorld(drivingIntel.world, now), now);
  }, [estimate.speedMps, signLimit, settings.unifiedRiskHudEnabled, drivingIntel]);

  // Manual smoothing strength (feature 16) and auto-stop timeout (feature 12).
  useEffect(() => {
    estimatorRef.current?.setSmoothing(settings.smoothing);
  }, [settings.smoothing]);
  useEffect(() => {
    tripRef.current.setAutoStopMs(settings.autoStopSec * 1000);
  }, [settings.autoStopSec]);

  // Crash recovery: finalize any trip left unfinished by an app kill (feature 13).
  useEffect(() => {
    (async () => {
      const snap = await loadActiveSnapshot();
      if (!snap) return;
      const recovered = TripEngine.restore(snap).finish(snap.lastT);
      await clearActiveSnapshot();
      if (recovered) {
        recovered.name = recovered.name ?? 'Recovered trip';
        await saveTrip(recovered);
        Alert.alert('Trip recovered', 'An interrupted trip was restored and saved.');
      }
    })();
  }, []);

  // Keep the screen awake while on this screen, per setting (feature 2).
  useEffect(() => {
    if (settings.keepAwake) activateKeepAwakeAsync('speedometer').catch(() => {});
    else deactivateKeepAwake('speedometer').catch(() => {});
    return () => {
      deactivateKeepAwake('speedometer').catch(() => {});
    };
  }, [settings.keepAwake]);

  // Daylight brightness boost while on the speedometer; restore on leave (feature 14).
  useEffect(() => {
    if (!settings.daylightBoost) return;
    let prev = 1;
    (async () => {
      try {
        const { status } = await Brightness.requestPermissionsAsync();
        if (status !== 'granted') return;
        prev = await Brightness.getBrightnessAsync().catch(() => 1);
        await Brightness.setBrightnessAsync(1).catch(() => {});
      } catch {
        // Brightness control unavailable on this device/platform — leave brightness as-is.
      }
    })();
    return () => {
      Brightness.setBrightnessAsync(prev).catch(() => {});
    };
  }, [settings.daylightBoost]);

  // On app foreground, drain background-collected fixes into the active trip (feature 1).
  useEffect(() => {
    const sub = AppState.addEventListener('change', async (state) => {
      if (state === 'active' && tripRef.current.active) {
        const fixes = await drainBackgroundFixes();
        if (fixes.length) {
          tripRef.current.ingestBackground(fixes);
          setTripLive(tripRef.current.live);
        }
      }
    });
    return () => sub.remove();
  }, []);

  // Feed GPS into estimator and (when recording) the trip engine.
  useEffect(() => {
    if (!fix || !estimatorRef.current) return;
    estimatorRef.current.onGps(fix);
    if (tripRef.current.active) {
      tripRef.current.onGps(fix, estimate.speedMps, estimate.mode);
    }
    // Keep a short rolling buffer of recent fixes for live grade/VAM (round 32).
    const hist = fixHistRef.current;
    hist.push({ t: fix.t, lat: fix.lat, lon: fix.lon, alt: fix.altitudeM });
    if (hist.length > 10) hist.shift();
  }, [fix]); // eslint-disable-line react-hooks/exhaustive-deps

  // Voice coaching cues during a trip (round 36).
  useEffect(() => {
    if (!tripActive) return;
    // Fueling / hydration cues (round 68).
    if (settings.fuelRemindersEnabled) {
      const elapsedMin = tripLive.durationMs / 60000;
      if (cueDue(elapsedMin, settings.drinkIntervalMin, drinkFiredRef.current)) {
        drinkFiredRef.current = cuesElapsed(elapsedMin, settings.drinkIntervalMin);
        speak('Time to drink.');
      }
      if (cueDue(elapsedMin, settings.eatIntervalMin, eatFiredRef.current)) {
        eatFiredRef.current = cuesElapsed(elapsedMin, settings.eatIntervalMin);
        speak('Time to eat.');
      }
    }
    // workout segment-change announcements
    if (settings.voiceWorkoutCues && settings.workoutEnabled) {
      const workout = buildIntervalWorkout(120, settings.workoutReps, settings.workoutHardSec, settings.workoutEasySec, 120);
      const pos = currentWorkoutSegment(workout, tripLive.durationMs / 1000);
      if (!pos.done && pos.index !== lastSegRef.current && pos.segment) {
        lastSegRef.current = pos.index;
        speak(workoutSegmentCue(pos.segment.kind, pos.segment.rep, settings.workoutReps));
      }
    }
    // halfway + goal-reached cues (daily goal)
    if (settings.voiceSplitPace && settings.dailyGoalKm > 0) {
      const todayKm = (todayM + tripLive.distanceM) / 1000;
      if (!halfwaySpokenRef.current && todayKm >= settings.dailyGoalKm * 0.5 && todayKm < settings.dailyGoalKm) {
        halfwaySpokenRef.current = true;
        speak(halfwayCue('your daily goal'));
      }
      if (!goalSpokenRef.current && todayKm >= settings.dailyGoalKm) {
        goalSpokenRef.current = true;
        speak(goalReachedCue(settings.dailyGoalKm, settings.units));
      }
    }
  }, [tripLive.distanceM, tripActive]); // eslint-disable-line react-hooks/exhaustive-deps

  const beginTrip = (now: number) => {
    tripRef.current.start(now);
    tripRef.current.setAutoStopMs(settings.autoStopSec * 1000);
    milestoneRef.current = new MilestoneTracker(settings.units);
    lastSegRef.current = -1;
    halfwaySpokenRef.current = false;
    goalSpokenRef.current = false;
    drinkFiredRef.current = 0;
    eatFiredRef.current = 0;
    setTripActive(true);
    setPaused(false);
    if (settings.voiceSummary) speak(tripStartCue(estimate.mode));
    if (settings.backgroundTracking) startBackgroundTracking().catch(() => {});
  };

  const togglePause = () => {
    tap();
    const trip = tripRef.current;
    if (trip.paused) {
      trip.resume(Date.now());
      setPaused(false);
    } else {
      trip.pause();
      setPaused(true);
    }
  };

  const endTrip = async (now: number) => {
    const trip = tripRef.current.finish(now);
    setTripActive(false);
    setPaused(false);
    await clearActiveSnapshot().catch(() => {});
    await stopBackgroundTracking().catch(() => {});
    if (trip) {
      if (settings.voiceSummary) speak(summaryCue(trip.distanceM, trip.durationMs, trip.avgSpeedMps, settings.units));
      // New top-speed personal record? (round 7, feature 13)
      const priorMax = personalBests(await listTrips()).topSpeedMps;
      if (trip.maxSpeedMps > priorMax && trip.maxSpeedMps > 3) {
        const d = mpsToDisplay(trip.maxSpeedMps, settings.units);
        speak('New top speed record!');
        notifyGoalReached(`New top speed: ${d.toFixed(0)} ${settings.units === 'kmh' ? 'km/h' : 'mph'}`).catch(() => {});
      }
      // Auto-name from start/end locality via reverse geocoding (feature 2), best-effort.
      try {
        const first = trip.route[0];
        const last = trip.route[trip.route.length - 1];
        const [a, b] = await Promise.all([
          Location.reverseGeocodeAsync({ latitude: first.lat, longitude: first.lon }),
          Location.reverseGeocodeAsync({ latitude: last.lat, longitude: last.lon }),
        ]);
        const start = a[0]?.district ?? a[0]?.city ?? a[0]?.name;
        const end = b[0]?.district ?? b[0]?.city ?? b[0]?.name;
        if (start && end) trip.name = start === end ? `Around ${start}` : `${start} → ${end}`;
      } catch {
        // geocoder unavailable -> leave unnamed
      }
      await saveTrip(trip);
      // All-time records book (round 69): announce any new PRs set by this trip.
      updateRecordBookForTrip(trip).then((improved) => {
        if (improved.length) {
          const labels = improved.map(recordLabel).join(', ');
          speak(`New record: ${improved.map(recordLabel)[0]}!`);
          notifyGoalReached(`New PR: ${labels}`).catch(() => {});
        }
      }).catch(() => {});
      // Auto-sync (round 3); on failure the trip is queued and retried later instead of lost.
      if (settings.cloudSync) {
        uploadTripToCloud(trip)
          .then((ok) => { if (!ok) markTripPending(trip.id); })
          .catch(() => markTripPending(trip.id));
      }

      // Daily-goal notification (feature 15)
      if (settings.notifyGoal && settings.dailyGoalKm > 0) {
        const today = distanceToday(await listTrips());
        if (today >= settings.dailyGoalKm * 1000) {
          const d = metresToDisplay(today, settings.units);
          notifyGoalReached(`${d.value.toFixed(1)} ${d.unit}`).catch(() => {});
        }
      }
    }
  };

  // Main estimation + alert + trip tick.
  useEffect(() => {
    const id = setInterval(() => {
      const est = estimatorRef.current;
      if (!est) return;
      const now = Date.now();
      const e = est.tick(now, bufferRef.current);
      setEstimate(e);

      // Live speed-trend (round 18): keep a short rolling buffer of recent speeds.
      const hist = speedHistRef.current;
      hist.push(e.speedMps);
      if (hist.length > 12) hist.shift();
      setTrend(speedTrend(hist));

      const displaySpeed = mpsToDisplay(e.speedMps, settings.units);

      // Graduated over-speed warnings (feature 3) + per-mode limit (10) + log (12)
      const limitMps = effectiveLimitMps(settings.perModeLimits, e.mode, settings.speedLimitKmh);
      const tier = settings.alertsEnabled ? overspeedTier(e.speedMps, limitMps) : 'ok';
      if (tier === 'over' || tier === 'severe') {
        overspeedBuzz(now);
        if (settings.voiceAlerts) announceOverLimit(now, displaySpeed, settings.units);
        if (tripRef.current.active) tripRef.current.noteOverspeed(now, e.speedMps, limitMps);
      }

      // Periodic spoken speed read-out (feature 2)
      if (settings.voiceEnabled) {
        announceSpeed(now, displaySpeed, settings.units, settings.voiceIntervalSec);
      }

      // Trip engine: harsh-event sampling + auto start/stop
      const trip = tripRef.current;
      const last = bufferRef.current[bufferRef.current.length - 1];
      if (last) setGforce({ ax: last.ax, ay: last.ay }); // feature 6 live g-force
      if (trip.active && last) {
        const ev = trip.onImu(last);
        // Hard-impact / incident detection (feature 3)
        if (ev?.kind === 'impact' && settings.impactDetection && now - lastImpactMs.current > 15000) {
          lastImpactMs.current = now;
          speak('Possible impact detected. Are you OK?');
          const buttons: Parameters<typeof Alert.alert>[2] = [{ text: "I'm OK", style: 'cancel' }];
          if (settings.emergencyContact) {
            // Open the SMS composer prefilled — user confirms the send (feature 10').
            buttons.push({
              text: 'Message contact',
              onPress: () =>
                Linking.openURL(`sms:${settings.emergencyContact}?body=${encodeURIComponent('I may have had an incident. Sent from Millenium Speedometer.')}`).catch(() =>
                  Alert.alert('Could not open Messages', `Text your contact directly: ${settings.emergencyContact}`)),
            });
          }
          buttons.push({ text: 'Call emergency', style: 'destructive', onPress: () => Linking.openURL('tel:911').catch(() => Alert.alert('Could not start the call', 'Dial your local emergency number directly.')) });
          Alert.alert('Possible impact detected', 'A sudden hard impact was detected. Are you OK?', buttons);
        }
      }

      if (settings.autoTrip) {
        if (!trip.active && TripEngine.shouldAutoStart(e.speedMps)) {
          beginTrip(now);
        } else if (trip.active && trip.shouldAutoStop(now)) {
          endTrip(now);
        }
      }
      // Auto-pause when stationary, auto-resume when movement returns (feature 11).
      if (settings.autoPause && trip.active && !trip.paused && trip.shouldAutoPause(now)) {
        trip.pause();
        setPaused(true);
      }
      if (settings.autoResume && trip.active && trip.paused && trip.shouldAutoResume(e.speedMps)) {
        trip.resume(now);
        setPaused(false);
      }

      if (trip.active) {
        setTripLive(trip.live);
        // Milestone voice cues every km/mi (feature 1)
        if (settings.voiceMilestones && milestoneRef.current) {
          const ms = milestoneRef.current.update(trip.live.distanceM);
          if (ms) {
            if (settings.voiceSplitPace) {
              const unitM = settings.units === 'kmh' ? 1000 : 1609.344;
              const pace = (trip.live.durationMs / 1000) / (trip.live.distanceM / unitM);
              speak(kmSplitCue(ms, pace, settings.units));
            } else {
              speak(`${ms} ${settings.units === 'kmh' ? 'kilometers' : 'miles'}`);
            }
          }
        }
        // Periodic snapshot for crash recovery (feature 13)
        if (now - lastSnapMs.current > 10000) {
          lastSnapMs.current = now;
          const snap = trip.snapshot();
          if (snap) saveActiveSnapshot(snap).catch(() => {});
        }
      }
    }, tickMs);
    return () => clearInterval(id);
  }, [
    bufferRef,
    tickMs,
    settings.speedLimitKmh,
    settings.alertsEnabled,
    settings.autoTrip,
    settings.backgroundTracking,
    settings.voiceEnabled,
    settings.voiceIntervalSec,
    settings.voiceAlerts,
    settings.impactDetection,
    settings.units,
    settings.cloudSync,
    settings.perModeLimits,
    settings.voiceMilestones,
    settings.autoResume,
    settings.autoPause,
  ]); // eslint-disable-line react-hooks/exhaustive-deps

  if (error) {
    return (
      <View style={styles.center}>
        <Text style={styles.err}>{error}</Text>
        <Text style={styles.hint}>Enable location to measure speed.</Text>
        <View style={styles.permActions}>
          <Pressable style={[styles.permBtn, { borderColor: settings.accent }]} onPress={() => { tap(); retryLocation(); }}>
            <Text style={[styles.permBtnText, { color: settings.accent }]}>{t(settings.locale, 'common.retry')}</Text>
          </Pressable>
          <Pressable style={[styles.permBtn, { borderColor: settings.accent }]} onPress={() => { tap(); Linking.openSettings().catch(() => {}); }}>
            <Text style={[styles.permBtnText, { color: settings.accent }]}>{t(settings.locale, 'common.openSettings')}</Text>
          </Pressable>
        </View>
      </View>
    );
  }
  if (!permission) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={settings.accent} />
        <Text style={styles.hint}>Requesting location…</Text>
      </View>
    );
  }

  const limitMps = effectiveLimitMps(settings.perModeLimits, estimate.mode, settings.speedLimitKmh);
  const overLimit = settings.alertsEnabled && limitMps > 0 && estimate.speedMps > limitMps;
  const dist = metresToDisplay(tripLive.distanceM, settings.units);
  const unit = settings.units === 'kmh' ? 'km/h' : 'mph';
  const alt = fix?.altitudeM != null ? altitudeToDisplay(fix.altitudeM, settings.units) : null;
  // GPS course when moving, magnetometer fallback when stationary (feature 14).
  const heading = fix?.headingDeg ?? magHeading;
  // Pace (min per km/mi) for pedestrian modes (feature 3).
  const showPace = estimate.mode === 'walk' || estimate.mode === 'run';
  const pace = showPace && estimate.speedMps > 0.3 ? paceLabel(estimate.speedMps, settings.units) : null;
  // Straight-line ETA to home (feature 9).
  const eta =
    settings.showEtaHome && settings.homeLat != null && settings.homeLon != null && fix
      ? etaTo(fix.lat, fix.lon, settings.homeLat, settings.homeLon, estimate.speedMps)
      : null;
  const etaDist = eta ? metresToDisplay(eta.distanceM, settings.units) : null;
  // Live ETA to a chosen saved destination (round 22, features 9, 10).
  const dest = places.length ? places[destIdx % places.length] : null;
  const destEta = dest && fix ? etaTo(fix.lat, fix.lon, dest.lat, dest.lon, estimate.speedMps) : null;
  const destDistM = dest && fix ? distanceToPlaceM(fix.lat, fix.lon, dest) : null;
  // Configurable secondary gauge readout (feature 12).
  const secondary = ((): { label: string; value: string } | null => {
    if (settings.secondaryMetric === 'tripDist') {
      const d = metresToDisplay(tripLive.distanceM, settings.units);
      return { label: 'Trip', value: `${d.value.toFixed(1)} ${d.unit}` };
    }
    if (settings.secondaryMetric === 'todayDist') {
      const d = metresToDisplay(todayM + tripLive.distanceM, settings.units);
      return { label: 'Today', value: `${d.value.toFixed(1)} ${d.unit}` };
    }
    if (settings.secondaryMetric === 'altitude' && alt) {
      return { label: 'Alt', value: `${alt.value.toFixed(0)} ${alt.unit}` };
    }
    return null;
  })();
  // Virtual pacer: ahead/behind a ghost at target speed (feature 7).
  const pacer =
    settings.virtualPacerKmh > 0 && tripActive
      ? pacerStatus(tripLive.distanceM, tripLive.durationMs, settings.virtualPacerKmh / 3.6)
      : null;

  // Ambient / clock mode: a minimal full-screen read-out, tap to exit (feature 14).
  if (ambient) {
    return (
      <Pressable style={styles.ambient} onPress={() => setAmbient(false)}>
        <Text style={[styles.ambientValue, { fontSize: 160 * settings.fontScale }]}>{mpsToDisplay(estimate.speedMps, settings.units).toFixed(0)} <Text style={styles.ambientTrend}>{trendArrow(trend)}</Text></Text>
        <Text style={styles.ambientUnit}>{unit}</Text>
        <Text style={styles.ambientHint}>tap to exit</Text>
      </Pressable>
    );
  }

  return (
    <View style={styles.container}>
      <View
        style={[styles.gaugeWrap, settings.hudMirror && styles.mirrored]}
        accessible
        accessibilityRole="text"
        accessibilityLabel={`${mpsToDisplay(estimate.speedMps, settings.units).toFixed(0)} ${settings.units === 'kmh' ? 'kilometres per hour' : 'miles per hour'}`}
      >
        <SpeedGauge
          estimate={estimate}
          maxKmh={settings.gaugeMaxKmh}
          units={settings.units}
          accent={settings.accent}
          overLimit={overLimit}
          style={settings.gaugeStyle}
          largeText={settings.largeText}
          highContrast={settings.highContrast}
          amberPct={settings.gaugeAmberPct}
          redPct={settings.gaugeRedPct}
        />
        {settings.showCompass && (
          <View style={styles.compass}>
            <CompassNeedle headingDeg={heading} />
          </View>
        )}
      </View>

      <View style={styles.row}>
        <GForceMeter ax={gforce.ax} ay={gforce.ay} />
        <View style={styles.signalCol}>
          <SignalBars accuracyM={fix?.accuracyM ?? null} />
          {throttle && <Text style={styles.saver}>battery saver</Text>}
        </View>
      </View>

      <ModeOverride value={modeOverride} onChange={setModeOverride} />

      {tripActive && settings.fuelRemindersEnabled && (() => {
        const elapsedMin = tripLive.durationMs / 60000;
        const drink = minutesToNextCue(elapsedMin, settings.drinkIntervalMin);
        const eat = minutesToNextCue(elapsedMin, settings.eatIntervalMin);
        return (
          <View style={[styles.workoutBanner, { borderColor: '#5db4ff' }]}>
            <Text style={[styles.workoutText, { color: '#5db4ff', fontSize: 13 }]}>💧 drink in {Math.ceil(drink)}m · 🍌 eat in {Math.ceil(eat)}m</Text>
          </View>
        );
      })()}

      {tripActive && settings.dailyGoalKm > 0 && (() => {
        const todayKm = (todayM + tripLive.distanceM) / 1000;
        const nudge = dailyGoalNudge(todayKm, settings.dailyGoalKm);
        return nudge ? <View style={styles.workoutBanner}><Text style={[styles.workoutText, { color: settings.accent }]}>{nudge}</Text></View> : null;
      })()}

      {!tripActive && settings.showDaylight && fix && (() => {
        const remaining = daylightRemainingMin(fix.lat, fix.lon, Date.now());
        if (remaining <= 0) return null;
        const planMin = todaysPlan.length ? Math.round((todaysPlan[0].targetKm > 0 ? todaysPlan[0].targetKm * 6 : 30)) : 0; // rough minutes for a planned session
        const tight = remaining <= 45;
        const planWarn = planMin > 0 && !enoughDaylightFor(fix.lat, fix.lon, planMin, Date.now());
        const c = tight || planWarn ? '#ffb84d' : '#37e6a0';
        return (
          <View style={[styles.workoutBanner, { borderColor: c }]}>
            <Text style={[styles.workoutText, { color: c }]}>☀️ {formatHm(remaining)} daylight left{planWarn ? ' — may not finish today\'s plan' : ''}</Text>
          </View>
        );
      })()}

      {!tripActive && settings.showRecommendations && summariesRef.current.length >= 3 && (() => {
        const recs = topRecommendations({ summaries: summariesRef.current, gear: [], body: [], planned: [] }, 1);
        if (recs.length === 0) return null;
        const r = recs[0];
        const c = r.priority >= 80 ? '#ff6b6b' : r.priority >= 50 ? '#ffb84d' : '#5db4ff';
        return <View style={[styles.workoutBanner, { borderColor: c }]}><Text style={[styles.workoutText, { color: c }]}>{r.icon} {r.title}</Text></View>;
      })()}

      {!tripActive && settings.showOnThisDay && (() => {
        const anniv = membershipAnniversary(summariesRef.current);
        const otd = onThisDay(summariesRef.current);
        if (anniv === 0 && otd.length === 0) return null;
        const msg = anniv > 0 ? `🎂 ${anniv} year${anniv === 1 ? '' : 's'} since your first trip!` : `📅 On this day: ${otd.length} past trip${otd.length === 1 ? '' : 's'}`;
        return <View style={[styles.workoutBanner, { borderColor: '#ffb84d' }]}><Text style={[styles.workoutText, { color: '#ffb84d' }]}>{msg}</Text></View>;
      })()}

      {!tripActive && todaysPlan.length > 0 && (() => {
        const p = todaysPlan[0];
        return <View style={[styles.workoutBanner, { borderColor: '#b48dff' }]}><Text style={[styles.workoutText, { color: '#b48dff' }]}>📋 Today's plan: {p.type}{p.targetKm > 0 ? ` ${p.targetKm} km` : ''}</Text></View>;
      })()}

      {!tripActive && settings.showReadiness && summariesRef.current.length >= 3 && (() => {
        const r = readinessScore(summariesRef.current);
        const c = r >= 80 ? '#37e6a0' : r >= 60 ? '#5db4ff' : r >= 40 ? '#ffb84d' : '#ff6b6b';
        return <View style={[styles.workoutBanner, { borderColor: c }]}><Text style={[styles.workoutText, { color: c }]}>Readiness {r}/100 · {readinessAdvice(r)}</Text></View>;
      })()}

      {activeCourse && fix && !tripActive && (() => {
        // Guide to the start when you've loaded a course but aren't on it yet.
        const g = startGuidance(fix.lat, fix.lon, heading, activeCourse.route, 40);
        if (g.atStart || g.distanceM > 5000) return null; // already there, or too far to bother
        const d = metresToDisplay(g.distanceM, settings.units);
        return (
          <View style={[styles.workoutBanner, { borderColor: '#b48dff' }]}>
            <Text style={[styles.workoutText, { color: '#b48dff' }]}>🚩 Start {d.value.toFixed(d.unit === 'km' ? 2 : 2)} {d.unit} {g.compass} · {g.hint}</Text>
          </View>
        );
      })()}

      {activeCourse && fix && (() => {
        const st = courseStatus(fix.lat, fix.lon, activeCourse.route, 50);
        const rem = metresToDisplay(st.remainingM, settings.units);
        const c = st.offCourse ? '#ff6b6b' : '#37e6a0';
        return (
          <View style={[styles.workoutBanner, { borderColor: c }]}>
            <Text style={[styles.workoutText, { color: c }]}>
              {st.offCourse ? `⚠️ Off course (${st.distanceToPathM}m)` : `🧭 ${activeCourse.name}: ${Math.round(st.fraction * 100)}% · ${rem.value.toFixed(1)} ${rem.unit} left`}
            </Text>
          </View>
        );
      })()}

      {activeCourse && fix && settings.courseTurnCues && courseTurns.length > 0 && (() => {
        const st = courseStatus(fix.lat, fix.lon, activeCourse.route, 50);
        const next = upcomingTurn(courseTurns, st.progressM, 200);
        if (!next) return null;
        // Speak the cue once when within ~120 m.
        if (settings.voiceEnabled && next.inM <= 120 && lastTurnAnnouncedRef.current !== next.turn.distanceM) {
          lastTurnAnnouncedRef.current = next.turn.distanceM;
          speak(turnInstruction(next.turn, next.inM));
        }
        return (
          <View style={[styles.workoutBanner, { borderColor: '#5db4ff' }]}>
            <Text style={[styles.workoutText, { color: '#5db4ff' }]}>{turnArrow(next.turn.direction)} {turnInstruction(next.turn, next.inM)}</Text>
          </View>
        );
      })()}

      {activeCourse && fix && tripActive && settings.courseGhostEnabled && courseRecordedSec(activeCourse.route) > 0 && (() => {
        const st = courseStatus(fix.lat, fix.lon, activeCourse.route, 50);
        const elapsedSec = tripLive.durationMs / 1000;
        if (elapsedSec < 3) return null;
        const gap = courseGhostGap(activeCourse.route, st.progressM, elapsedSec);
        const proj = projectedCourseFinishSec(activeCourse.route, st.progressM, elapsedSec);
        const recSec = courseRecordedSec(activeCourse.route);
        const c = gap.ahead ? '#37e6a0' : '#ff6b6b';
        const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
        const stepM = settings.units === 'kmh' ? 1000 : 1609.344;
        const target = nextSplitTargetSec(activeCourse.route, st.progressM, stepM);
        return (
          <View style={[styles.workoutBanner, { borderColor: c }]}>
            <Text style={[styles.workoutText, { color: c }]}>
              👻 {formatGap(gap.gapSec)} vs PR · proj {fmt(proj)} / {fmt(recSec)}
            </Text>
            {target && (
              <Text style={[styles.workoutText, { color: '#9aa5b8', fontSize: 12 }]}>
                Next {Math.round(target.markM / stepM)}{settings.units === 'kmh' ? 'km' : 'mi'} PR split: {fmt(target.targetSec)}
              </Text>
            )}
          </View>
        );
      })()}

      {tripActive && (settings.workoutEnabled || activeTemplate) && (() => {
        const totalReps = activeTemplate ? activeTemplate.reps : settings.workoutReps;
        const workout = activeTemplate
          ? templateToWorkout(activeTemplate)
          : buildIntervalWorkout(120, settings.workoutReps, settings.workoutHardSec, settings.workoutEasySec, 120);
        const pos = currentWorkoutSegment(workout, tripLive.durationMs / 1000);
        const name = activeTemplate ? `${activeTemplate.name} · ` : '';
        if (pos.done) return <View style={styles.workoutBanner}><Text style={styles.workoutText}>🏁 {name}Workout complete!</Text></View>;
        const seg = pos.segment!;
        const color = seg.kind === 'hard' ? '#ff6b6b' : seg.kind === 'easy' ? '#37e6a0' : '#5db4ff';
        const label = seg.kind === 'hard' ? `HARD${seg.rep ? ` ${seg.rep}/${totalReps}` : ''}` : seg.kind.toUpperCase();
        return (
          <View style={[styles.workoutBanner, { borderColor: color }]}>
            <Text style={[styles.workoutText, { color }]}>{name}{label} · {pos.remainingSec}s left</Text>
          </View>
        );
      })()}

      {tripActive && settings.breakReminderMin > 0 && estimate.mode === 'vehicle' && (() => {
        const br = drivingBreakDue(tripLive.durationMs, settings.breakReminderMin);
        return br.due ? (
          <View style={styles.breakBanner}><Text style={styles.breakText}>☕ {br.message}</Text></View>
        ) : null;
      })()}

      {tripActive && (
        <View style={styles.tripHud}>
          <Stat label="Trip" value={`${dist.value.toFixed(2)} ${dist.unit}`} />
          <Stat label="Max" value={`${mpsToDisplay(tripLive.maxSpeedMps, settings.units).toFixed(0)}`} />
          <Stat label="Avg" value={`${mpsToDisplay(tripLive.avgSpeedMps, settings.units).toFixed(0)}`} />
          <Stat label="Climb" value={`${altitudeToDisplay(tripLive.elevationGainM, settings.units).value.toFixed(0)}`} />
          <Stat label="Events" value={`${tripLive.harshCount}`} />
          {(() => {
            // Live ETA to the next 5 km mark at the trip's average pace (round 20).
            const stepM = settings.units === 'kmh' ? 5000 : 5 * 1609.344;
            const nextMark = (Math.floor(tripLive.distanceM / stepM) + 1) * stepM;
            const proj = projectArrival(tripLive.distanceM, tripLive.durationMs, nextMark);
            if (proj.etaSec == null) return null;
            const markDisp = metresToDisplay(nextMark, settings.units);
            return <Stat label={`ETA ${markDisp.value.toFixed(0)}${markDisp.unit}`} value={formatEta(proj.etaSec)} />;
          })()}
          {settings.virtualPacerKmh > 0 && tripLive.distanceM > 50 && (() => {
            // Time-based pacing vs the target average speed (round 24).
            const targetMps = settings.virtualPacerKmh / 3.6;
            const targetSec = tripLive.distanceM / targetMps;
            const adv = pacingAdvice(tripLive.distanceM, tripLive.durationMs / 1000, tripLive.distanceM, targetSec);
            return <Stat label="Pace coach" value={adv.message} />;
          })()}
          {settings.ghostEnabled && settings.virtualPacerKmh > 0 && tripLive.durationMs > 3000 && (() => {
            // Ghost race vs a steady runner at the pacer speed (round 29).
            const g = ghostGap(tripLive.distanceM, tripLive.durationMs / 1000, settings.virtualPacerKmh / 3.6);
            const gm = metresToDisplay(Math.abs(g.gapM), settings.units);
            return <Stat label="Ghost" value={`${g.ahead ? '+' : '-'}${gm.value < 1 ? Math.abs(g.gapM) + 'm' : gm.value.toFixed(2) + gm.unit} (${g.ahead ? 'ahead' : 'behind'})`} />;
          })()}
        </View>
      )}

      <View style={styles.stats}>
        <Stat label="Mode" value={`${estimate.mode} ${(estimate.modeConfidence * 100).toFixed(0)}%`} />
        <Stat label="Trend" value={`${trendArrow(trend)} ${trend}`} />
        {settings.showKnots && <Stat label="Knots" value={`${mpsToKnots(estimate.speedMps)}`} />}
        {settings.showStoppingDistance && estimate.speedMps > 1 && (
          <Stat label="Stop dist" value={`${stoppingDistanceM(estimate.speedMps, settings.reactionTimeSec).toFixed(0)} m`} />
        )}
        {settings.showStoppingDistance && estimate.speedMps > 1 && (
          <Stat label="Follow 2s" value={`${safeFollowingDistanceM(estimate.speedMps, 2).toFixed(0)} m`} />
        )}
        {tileVisible('grade', settings.hiddenTiles) && (() => {
          const g = instantGradePct(fixHistRef.current);
          if (g === 0) return null;
          return <Stat label="Grade" value={`${g > 0 ? '+' : ''}${g}% ${gradeLabel(g)}`} />;
        })()}
        {tileVisible('vam', settings.hiddenTiles) && (() => {
          const vam = climbRateMPerHour(fixHistRef.current);
          return vam > 50 ? <Stat label="VAM" value={`${vam} m/h`} /> : null;
        })()}
        {tileVisible('bearing', settings.hiddenTiles) && dest && fix && (() => {
          const tb = bearingDeg(fix.lat, fix.lon, dest.lat, dest.lon);
          const rel = relativeBearingDeg(heading ?? 0, tb);
          return <Stat label={`To ${dest.name}`} value={heading == null ? compass16(tb) : `${compass16(tb)} ${turnHint(rel)}`} />;
        })()}
        {tileVisible('vsLast', settings.hiddenTiles) && tripActive && lastModeDistM > 0 && (() => {
          const v = vsLastOfMode(tripLive.distanceM, lastModeDistM);
          return <Stat label={`vs last ${estimate.mode}`} value={v.message} />;
        })()}
        <Stat label="GPS age" value={estimate.gpsAgeMs === Infinity ? '—' : `${(estimate.gpsAgeMs / 1000).toFixed(1)}s`} />
        <Stat label="Accuracy" value={fix?.accuracyM != null ? `${fix.accuracyM.toFixed(0)}m` : '—'} />
        {alt && <Stat label="Altitude" value={`${alt.value.toFixed(0)} ${alt.unit}`} />}
        {pace && <Stat label="Pace" value={pace} />}
        {pedestrian && pedoAvailable && <Stat label="Cadence" value={`${cadence}/min`} />}
        {pedestrian && pedoAvailable && cadence > 0 && <Stat label="Stride" value={`${strideLengthM(estimate.speedMps, cadence).toFixed(2)}m`} />}
        {(pedestrian || estimate.mode === 'bike') && estimate.speedMps > 0.5 && (
          <Stat label="Burn" value={`${kcalPerMin(estimate.mode, estimate.speedMps).toFixed(1)} kcal/min`} />
        )}
        {eta && etaDist && <Stat label="To home" value={`${etaDist.value.toFixed(1)}${etaDist.unit} · ${formatEta(eta.etaSeconds)} (arr ${etaClock(eta.etaSeconds)})`} />}
        {dest && destEta && destDistM != null && (
          <Pressable onPress={() => { tap(); setDestIdx((i) => i + 1); }}>
            <Stat
              label={`→ ${dest.name}${places.length > 1 ? ' (tap)' : ''}`}
              value={`${metresToDisplay(destDistM, settings.units).value.toFixed(1)}${metresToDisplay(destDistM, settings.units).unit} · ${formatEta(destEta.etaSeconds)}`}
            />
          </Pressable>
        )}
        {secondary && <Stat label={secondary.label} value={secondary.value} />}
        {odoM > 0 && (() => { const ms = distanceToNextMilestone(odoM + tripLive.distanceM); const d = metresToDisplay(ms.remainingM, settings.units); return <Stat label="Next 100k" value={`${d.value.toFixed(1)} ${d.unit}`} />; })()}
        {pacer && <Stat label="Pacer" value={`${pacer.aheadM >= 0 ? '+' : ''}${pacer.aheadM.toFixed(0)}m`} />}
      </View>

      {settings.signRecognitionEnabled && signLimit != null && (
        <SpeedLimitBanner limit={signLimit} speedMps={estimate.speedMps} units={settings.units} tolerancePct={settings.overspeedTolerancePct} />
      )}
      {settings.unifiedRiskHudEnabled && <DrivingRiskHud risk={drivingIntel.risk} alert={drivingIntel.alert} />}
      {settings.showMlOverlay && <MlOverlay estimate={estimate} units={settings.units} diag={estimatorRef.current?.diagnostics()} />}
      {showIntervals && <IntervalTimer accent={settings.accent} />}

      <View style={styles.quickRow}>
        <Pressable onPress={() => { tap(); setShowIntervals((v) => !v); }}><Text style={styles.quickBtn}>{showIntervals ? 'Hide timer' : 'Intervals'}</Text></Pressable>
        <Pressable onPress={() => { tap(); setAmbient(true); }}><Text style={styles.quickBtn}>Ambient</Text></Pressable>
      </View>

      {tripActive && fix && settings.showWaypointButtons && (
        <View style={styles.waypointRow}>
          {WAYPOINT_KINDS.map((k) => (
            <Pressable
              key={k}
              style={styles.wpBtn}
              accessibilityRole="button"
              accessibilityLabel={`Mark ${k} waypoint`}
              onPress={() => { tap(); const wp = tripRef.current.markWaypoint(k, fix); if (wp) speak('Marked'); }}
            >
              <Text style={styles.wpIcon}>{waypointIcon(k)}</Text>
            </Pressable>
          ))}
        </View>
      )}

      <View style={styles.tripBtns}>
        {tripActive && (
          <Pressable onPress={() => { tap(); tripRef.current.markLap(Date.now()); }} style={[styles.tripBtn, styles.lapBtn]}>
            <Text style={styles.lapText}>{t(settings.locale, 'trip.lap')}</Text>
          </Pressable>
        )}
        {tripActive && (
          <Pressable onPress={togglePause} style={[styles.tripBtn, styles.pauseBtn]}>
            <Text style={styles.pauseText}>{paused ? t(settings.locale, 'trip.resume') : t(settings.locale, 'trip.pause')}</Text>
          </Pressable>
        )}
        <Pressable
          onPress={() => {
            tap();
            tripActive ? endTrip(Date.now()) : beginTrip(Date.now());
          }}
          accessibilityRole="button"
          accessibilityLabel={tripActive ? t(settings.locale, 'trip.stop') : t(settings.locale, 'trip.start')}
          style={[styles.tripBtn, tripActive && styles.tripBtnStop]}
        >
          <Text style={styles.tripBtnText}>{tripActive ? t(settings.locale, 'trip.stop') : t(settings.locale, 'trip.start')}</Text>
        </Pressable>
      </View>

      <Text style={styles.model}>
        model: {modelVersion} · {models.loaded ? 'ML on' : 'Kalman only'} · {unit}
        {settings.hudMirror ? ' · HUD' : ''}
      </Text>
    </View>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue}>{value}</Text>
    </View>
  );
}

/** Pace as min:ss per km or mile (feature 3). */
function paceLabel(speedMps: number, units: 'kmh' | 'mph'): string {
  const perUnitM = units === 'kmh' ? 1000 : 1609.344;
  const secPerUnit = perUnitM / speedMps;
  const m = Math.floor(secPerUnit / 60);
  const s = Math.round(secPerUnit % 60);
  return `${m}:${s.toString().padStart(2, '0')} /${units === 'kmh' ? 'km' : 'mi'}`;
}

/** Manual transport-mode override chips (feature 11): "Auto" returns control to HAR. */
function ModeOverride({ value, onChange }: { value: TransportMode | null; onChange: (m: TransportMode | null) => void }) {
  const opts: (TransportMode | null)[] = [null, ...MODES];
  return (
    <View style={styles.modeRow}>
      {opts.map((m) => (
        <Pressable key={m ?? 'auto'} onPress={() => { tap(); onChange(m); }} style={[styles.modeChip, value === m && styles.modeChipOn]}>
          <Text style={[styles.modeChipText, value === m && styles.modeChipTextOn]}>{m ?? 'auto'}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 20, paddingVertical: 16 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10 },
  gaugeWrap: { alignItems: 'center', justifyContent: 'center' },
  mirrored: { transform: [{ scaleX: -1 }] },
  compass: { position: 'absolute', bottom: -8, right: 8 },
  stats: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 18, paddingHorizontal: 20 },
  tripHud: { flexDirection: 'row', gap: 18, backgroundColor: '#0b0f1a', borderRadius: 14, paddingVertical: 12, paddingHorizontal: 18 },
  breakBanner: { backgroundColor: '#2a2410', borderColor: '#ffb84d', borderWidth: 1, borderRadius: 12, padding: 12 },
  breakText: { color: '#ffce80', fontSize: 14, fontWeight: '700', textAlign: 'center' },
  workoutBanner: { backgroundColor: '#0b0f1a', borderColor: '#5db4ff', borderWidth: 1, borderRadius: 12, padding: 12 },
  workoutText: { color: '#5db4ff', fontSize: 16, fontWeight: '800', textAlign: 'center' },
  stat: { alignItems: 'center', minWidth: 58 },
  statLabel: { color: '#5b6577', fontSize: 11, textTransform: 'uppercase', letterSpacing: 0.5 },
  statValue: { color: '#cfd6e4', fontSize: 16, fontWeight: '600', marginTop: 2 },
  waypointRow: { flexDirection: 'row', gap: 8, justifyContent: 'center', flexWrap: 'wrap' },
  wpBtn: { width: 46, height: 46, borderRadius: 23, backgroundColor: '#0b0f1a', borderWidth: 1, borderColor: '#2a3346', alignItems: 'center', justifyContent: 'center' },
  wpIcon: { fontSize: 20 },
  tripBtns: { flexDirection: 'row', gap: 12 },
  tripBtn: { backgroundColor: '#37e6a0', borderRadius: 14, paddingVertical: 14, paddingHorizontal: 32 },
  tripBtnStop: { backgroundColor: '#ff6b6b' },
  tripBtnText: { color: '#06080f', fontSize: 16, fontWeight: '800' },
  pauseBtn: { backgroundColor: '#ffb84d' },
  pauseText: { color: '#06080f', fontSize: 16, fontWeight: '800' },
  lapBtn: { backgroundColor: '#5db4ff', paddingHorizontal: 24 },
  lapText: { color: '#06080f', fontSize: 16, fontWeight: '800' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 24 },
  signalCol: { alignItems: 'center', gap: 4 },
  saver: { color: '#ffb84d', fontSize: 10 },
  modeRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6, paddingHorizontal: 16 },
  modeChip: { borderWidth: 1, borderColor: '#2a3346', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 5 },
  modeChipOn: { backgroundColor: '#5db4ff', borderColor: '#5db4ff' },
  modeChipText: { color: '#9aa5b8', fontSize: 12, fontWeight: '600' },
  modeChipTextOn: { color: '#06080f' },
  model: { color: '#3f4858', fontSize: 11 },
  err: { color: '#ff6b6b', fontSize: 16 },
  hint: { color: '#9aa5b8', fontSize: 14 },
  permActions: { flexDirection: 'row', gap: 12, marginTop: 8 },
  permBtn: { borderWidth: 1, borderRadius: 8, paddingHorizontal: 16, paddingVertical: 8 },
  permBtnText: { fontWeight: '700', fontSize: 14 },
  quickRow: { flexDirection: 'row', gap: 24 },
  quickBtn: { color: '#5db4ff', fontSize: 13, fontWeight: '600' },
  ambient: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  ambientValue: { color: '#fff', fontSize: 160, fontWeight: '900', fontVariant: ['tabular-nums'] },
  ambientUnit: { color: '#9aa5b8', fontSize: 24, marginTop: -20 },
  ambientTrend: { color: '#5db4ff', fontSize: 60 },
  ambientHint: { color: '#3f4858', fontSize: 12, position: 'absolute', bottom: 30 },
});

