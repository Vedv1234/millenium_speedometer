import React, { useEffect, useState, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { View, Text, StyleSheet, ScrollView, RefreshControl, Pressable, Alert, Share, TextInput } from 'react-native';
import { listTrips, loadTrip, TripSummary } from '../storage/trips';
import { metresToDisplay, mpsToDisplay } from '../trip/geo';
import { useSettings } from '../state/settings';
import { BarChart, Bar } from '../components/BarChart';
import { ProgressRing } from '../components/ProgressRing';
import { RouteHeatmap } from '../components/RouteHeatmap';
import { CalendarHeatmap } from '../components/CalendarHeatmap';
import { MODES, TransportMode, RoutePoint, Trip } from '../types';
import { personalBests, dailyGoalProgress, goalStreak, distanceToday } from '../stats/records';
import { exportBackup, importBackup } from '../storage/backup';
import { filterByPeriod, PERIODS, StatsPeriod } from '../stats/period';
import { tripsByHour, tripsByWeekday, rollingDistanceM } from '../stats/timePatterns';
import { exportMonthlyReport } from '../stats/report';
import { averagesByMode, activeDayCount, consistencyScore, topTrips, tripsPerWeek } from '../stats/aggregate';
import { weekOverWeek, mostActiveWeekday } from '../stats/progress';
import { partOfDayStats, currentAndLongestActiveStreak, tripDensity } from '../stats/timeAggregate';
import { fitnessSummary } from '../stats/loadTrend';
import { monthDistanceForecast, modeShare, monthlyTotals } from '../stats/forecast';
import { evaluateAchievements } from '../stats/achievements';
import { yearlyProjection } from '../stats/goals';
import { weeklySummaryText } from '../stats/weeklySummary';
import { restRecommendation } from '../stats/recovery';
import { bestDistanceDay, bestDistanceWeek } from '../stats/records3';
import { lifetimeCarbon } from '../stats/environment';
import { yearInReview } from '../stats/yearReview';
import { speedTrendSlope } from '../stats/trends';
import { weeklyActiveMinutes, activeMinutesGoalPct } from '../stats/activeMinutes';
import { weekdayHourMatrix } from '../stats/activityMatrix';
import { recordTimeline } from '../stats/prTimeline';
import { tripOfTheWeek } from '../stats/highlight';
import { exportSummariesCsv } from '../stats/summaryCsv';
import { typicalSpeedByMode } from '../stats/planning';
import { inactivityStatus } from '../stats/reminders';
import { weeklyActiveCaloriesEst } from '../stats/calorieGoal';
import { racePredictions } from '../stats/racePredict';
import { trainingMonotony } from '../stats/monotony';
import { co2Equivalents } from '../stats/equivalents';
import { convertDistance } from '../stats/converter';
import { journalEntries, journalStats, notePreview, moodEmoji } from '../stats/journal';
import { fitnessAge } from '../stats/fitnessAge';
import { vo2maxEstimate } from '../stats/effort2';
import { listPlaces, SavedPlace } from '../storage/places';
import { visitsByPlace, detectCommutes } from '../stats/placeStats';
import { bestEffortsAcrossTrips } from '../stats/bestEfforts';
import { avgSpeedByWeekday, bestWeekday } from '../stats/weekdayPerf';
import { levelProgress } from '../stats/levels';
import { improvementRate } from '../stats/improvement';
import { suggestChallenges } from '../stats/challenges';
import { goalCompletionDate } from '../stats/goalForecast';
import { distanceBySeason } from '../stats/seasonality';
import { crossedMilestones } from '../stats/milestoneLog';
import { findDuplicateTrips, estimateStorageBytes, restGaps } from '../stats/dataTools';
import { weekdayVsWeekend } from '../stats/comparisons';
import { dayBreakdown, monthOverMonth } from '../stats/digest';
import { recentActivityStrip, regularityGrade } from '../stats/streakStrip';
import { funFacts } from '../stats/funFacts';
import { suggestNextGoal } from '../stats/nextGoal';
import { statsShareText } from '../stats/shareText';
import { quickGlance } from '../stats/quickGlance';
import { modeActivity, bestTimeOfDay } from '../stats/modeActivity';
import { compactNumber } from '../utils/numberFormat';
import { relativeTimeLabel } from '../utils/relativeTime';
import { tagBreakdown } from '../stats/tagStats';
import { climbingByMode, biggestClimbs } from '../stats/climbingTotals';
import { generateWeeklyPlan } from '../coach/weeklyPlan';
import { heartRateZones } from '../coach/hrZones';
import { exportTripsIcs } from '../export/ics';
import { recencyWeightedAvgSpeed } from '../stats/recencyWeighted';
import { comebackDetection } from '../stats/comeback';
import { easyHardRatio } from '../stats/effortBalance';
import { projectedFitness } from '../stats/projectedFitness';
import { weeklyVolumeRamp } from '../stats/volumeRamp';
import { bestMonth, averageTripStats, weekIntensityLevels, busiestStartHour } from '../stats/overview';
import { dailyTip, contextualTips } from '../tips/tips';
import { weeklyRecap } from '../stats/recap';
import { nextWeeklyTime, weekdayName } from '../notify/weekly';
import { streakAtRisk, dailyGoalNudge, weeklyGoalNudge, milestoneNudge } from '../notify/nudges';
import { listRoutes, removeRoute, SavedRoute } from '../storage/routes';
import { findRouteAttempts } from '../routes/signature';
import { routePR } from '../routes/leaderboard';
import { listGear, Gear } from '../storage/gear';
import { gearStatus } from '../gear/mileage';
import { weeklyRpeLoad, averageRpe } from '../stats/rpe';
import { speedByWeather, speedBySurface, bestConditions, averageFeeling } from '../stats/conditions';
import { listGoals } from '../storage/goals';
import { CustomGoal, goalProgress, goalOnTrack, summarizeGoals } from '../goals/progress';
import { acwr, acwrZone, readinessScore, readinessAdvice, dailyLoadSeries, weeklyLoadSeries, hardDaysThisWeek, daysSinceLastHard } from '../load/readiness';
import { listPlanned, setPlannedDone } from '../storage/plannedWorkouts';
import { PlannedWorkout, upcomingPlanned, planAdherence, isPlannedComplete, weeklyPlannedKm } from '../plan/scheduled';
import { Waypoint } from '../types';
import { waypointsByKind, waypointIcon } from '../stats/waypoints';
import { exportAllTripsGpx } from '../trip/gpx';
import { buildActivityFeed, groupFeed } from '../feed/build';
import { onThisDay, daysSinceFirstTrip, membershipAnniversary, yearOverYear } from '../history/onThisDay';
import { buildRecommendations } from '../recommend/engine';
import { evenSplitPlan, negativeSplitPlan, formatPlanText, formatClock, formatPaceMMSS, RACE_PRESETS_KM, PlanSplit } from '../calc/racePlan';
import { trainingPaces, equivalentRaceTimes, ZONE_LABELS } from '../calc/trainingPaces';
import { commuteCorridors, leaveByMs, predictArrivalMs, nextDailyArrival } from '../commute/predict';
import { shareLifetimeReport } from '../report/share';
import { feelingByMode, feelingByDistanceBand, enjoymentInsights } from '../stats/enjoyment';
import { listCollections, SavedCollection } from '../storage/collections';
import { collectionStats } from '../collections/filter';
import { sunTimes, daylightLengthMin, goldenHourWindows, formatHm } from '../sun/times';
import { cpFromTrip, ftpFromCp } from '../cycling/criticalPower';
import { wbalFromTrip, wbalLabel } from '../cycling/wbal';
import { getRecordBook } from '../storage/recordBook';
import { RecordBook, recordLabel, isTimeRecord } from '../records/book';
import { listPrHistory } from '../storage/prHistory';
import { PrHistory, progressionFor, progressionImprovementPct, prCountByKey, recordKeysByActivity } from '../records/history';
import { recordsShareText } from '../records/export';
import { exportRecordsMd, exportRecordsCsv, exportPrHistoryCsv } from '../records/share';
import { prInsights } from '../records/insights';
import { dataHealthScore, qualityBreakdown, anomalousTrips, flagLabel } from '../quality/anomaly';
import { listBodyEntries } from '../storage/bodyLog';
import { BodyEntry, latestWeight, weightChange, weightTrendSlope, weightSparkline, bmi, bmiCategory } from '../body/log';
import { usePalette } from '../state/theme';
import { tap } from '../utils/haptics';
import { CollapseProvider, useCollapse } from '../state/collapse';
import { cardMatchesQuery } from '../stats/cardFilter';
import { t as tr } from '../i18n/strings';

/**
 * Aggregate statistics across all saved trips (feature 6): lifetime totals, transport-mode
 * breakdown, average smoothness, and a last-7-days distance chart.
 */
export function StatsScreen() {
  return (
    <CollapseProvider>
      <StatsScreenInner />
    </CollapseProvider>
  );
}

function StatsScreenInner() {
  const { settings } = useSettings();
  const palette = usePalette();
  const { collapseAll, expandAll, query, setQuery, starredOnly, setStarredOnly } = useCollapse();
  const [allTrips, setAllTrips] = useState<TripSummary[]>([]);
  const [routes, setRoutes] = useState<RoutePoint[][]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [period, setPeriodState] = useState<StatsPeriod>('all');
  const setPeriod = useCallback((p: StatsPeriod) => {
    setPeriodState(p);
    AsyncStorage.setItem('stats:period', p).catch(() => {});
  }, []);
  useEffect(() => {
    AsyncStorage.getItem('stats:period').then((p) => {
      if (p && (PERIODS as string[]).includes(p)) setPeriodState(p as StatsPeriod);
    });
  }, []);
  const [places, setPlaces] = useState<SavedPlace[]>([]);
  const [savedRoutes, setSavedRoutes] = useState<SavedRoute[]>([]);
  const [gear, setGear] = useState<Gear[]>([]);
  const [customGoals, setCustomGoals] = useState<CustomGoal[]>([]);
  const [planned, setPlanned] = useState<PlannedWorkout[]>([]);
  const [recentWaypoints, setRecentWaypoints] = useState<Waypoint[]>([]);
  const [recentFull, setRecentFull] = useState<Trip[]>([]);
  const [body, setBody] = useState<BodyEntry[]>([]);
  const [planKmIdx, setPlanKmIdx] = useState(0); // index into RACE_PRESETS_KM
  const [planMin, setPlanMin] = useState('25');
  const [planNegative, setPlanNegative] = useState(false);
  const [paceKmIdx, setPaceKmIdx] = useState(1); // recent-race distance for training paces
  const [paceMin, setPaceMin] = useState('50');
  const [collections, setCollections] = useState<SavedCollection[]>([]);
  const [recordBook, setRecordBook] = useState<RecordBook>({});
  const [prHistory, setPrHistory] = useState<PrHistory>([]);
  const [prKey, setPrKey] = useState<string>('');
  const trips = filterByPeriod(allTrips, period);

  const load = useCallback(async () => {
    const summaries = await listTrips();
    setAllTrips(summaries);
    setPlaces(await listPlaces());
    setSavedRoutes(await listRoutes());
    setGear(await listGear());
    setCustomGoals(await listGoals());
    setPlanned(await listPlanned());
    setBody(await listBodyEntries());
    setCollections(await listCollections());
    setRecordBook(await getRecordBook());
    setPrHistory(await listPrHistory());
    // Load routes of the most recent trips for the heatmap (bounded for performance).
    const recent = summaries.slice(0, 15);
    const full = await Promise.all(recent.map((s) => loadTrip(s.id)));
    const loaded = full.filter((t): t is NonNullable<typeof t> => !!t);
    setRoutes(loaded.map((t) => t.route));
    setRecentWaypoints(loaded.flatMap((t) => t.waypoints ?? []));
    setRecentFull(loaded);
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const doBackup = async () => {
    tap();
    try {
      await exportBackup();
    } catch {
      Alert.alert('Backup failed');
    }
  };
  const doRestore = async () => {
    tap();
    try {
      const n = await importBackup();
      Alert.alert('Import', n > 0 ? `Imported ${n} trip(s).` : 'No new trips imported.');
      await load();
    } catch {
      Alert.alert('Import failed', 'Not a valid backup file.');
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const totalDist = trips.reduce((s, t) => s + t.distanceM, 0);
  const totalTime = trips.reduce((s, t) => s + t.durationMs, 0);
  const avgSmooth = trips.length ? Math.round(trips.reduce((s, t) => s + t.smoothnessScore, 0) / trips.length) : 0;
  const maxSpeed = trips.reduce((m, t) => Math.max(m, t.maxSpeedMps), 0);

  const dist = metresToDisplay(totalDist, settings.units);
  const unit = settings.units === 'kmh' ? 'km/h' : 'mph';

  // Mode breakdown by distance.
  const modeBars: Bar[] = MODES.map((m) => ({
    label: m.slice(0, 4),
    value: trips.filter((t) => t.mode === (m as TransportMode)).reduce((s, t) => s + t.distanceM, 0),
  })).filter((b) => b.value > 0);

  // Last 7 days distance.
  const now = Date.now();
  const dayBars: Bar[] = Array.from({ length: 7 }, (_, i) => {
    const dayStart = new Date(now - (6 - i) * 86400000);
    dayStart.setHours(0, 0, 0, 0);
    const dayEnd = dayStart.getTime() + 86400000;
    const value = trips
      .filter((t) => {
        const ts = new Date(t.startedUtc).getTime();
        return ts >= dayStart.getTime() && ts < dayEnd;
      })
      .reduce((s, t) => s + t.distanceM, 0);
    return { label: ['S', 'M', 'T', 'W', 'T', 'F', 'S'][dayStart.getDay()], value };
  });

  return (
    <ScrollView
      style={{ backgroundColor: palette.bg }}
      contentContainerStyle={styles.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={settings.accent} />}
    >
      <Text style={[styles.h1, { color: palette.text }]}>Statistics</Text>

      {allTrips.length > 0 && (() => {
        const g = quickGlance(allTrips);
        const td = metresToDisplay(g.todayM, settings.units);
        const wk = metresToDisplay(g.weekM, settings.units);
        return (
          <View style={styles.glance}>
            <View style={styles.glanceItem}><Text style={[styles.glanceVal, { color: settings.accent }]}>{td.value.toFixed(1)}</Text><Text style={styles.glanceLbl}>{td.unit} today</Text></View>
            <View style={styles.glanceItem}><Text style={[styles.glanceVal, { color: settings.accent }]}>{wk.value.toFixed(0)}</Text><Text style={styles.glanceLbl}>{wk.unit} this wk</Text></View>
            <View style={styles.glanceItem}><Text style={[styles.glanceVal, { color: settings.accent }]}>{g.currentStreak}</Text><Text style={styles.glanceLbl}>day streak</Text></View>
            <View style={styles.glanceItem}><Text style={[styles.glanceVal, { color: settings.accent }]}>L{g.level}</Text><Text style={styles.glanceLbl}>{g.levelTitle}</Text></View>
          </View>
        );
      })()}

      <View style={styles.periodRow}>
        {PERIODS.map((p) => (
          <Pressable key={p} onPress={() => { tap(); setPeriod(p); }} style={[styles.periodChip, period === p && styles.periodOn]}>
            <Text style={[styles.periodText, period === p && styles.periodTextOn]}>{p}</Text>
          </Pressable>
        ))}
      </View>

      <View style={styles.searchRow}>
        <TextInput
          style={styles.searchBox}
          value={query}
          onChangeText={setQuery}
          placeholder="Search stats…"
          placeholderTextColor="#5b6577"
          autoCapitalize="none"
        />
        {query.length > 0 && <Pressable onPress={() => { tap(); setQuery(''); }}><Text style={styles.collapseBtn}>Clear</Text></Pressable>}
        <Pressable onPress={() => { tap(); setStarredOnly(!starredOnly); }}>
          <Text style={[styles.collapseBtn, { color: starredOnly ? '#ffb84d' : '#5b6577' }]}>{starredOnly ? '★ Starred' : '☆ All'}</Text>
        </Pressable>
      </View>

      <View style={styles.collapseRow}>
        <Pressable onPress={() => { tap(); expandAll(); }}><Text style={styles.collapseBtn}>Expand all</Text></Pressable>
        <Pressable onPress={() => { tap(); collapseAll(); }}><Text style={styles.collapseBtn}>Collapse all</Text></Pressable>
      </View>

      <View style={styles.grid}>
        <Kpi label="Total distance" value={`${dist.value.toFixed(1)}`} unit={dist.unit} accent={settings.accent} />
        <Kpi label="Total time" value={fmtH(totalTime)} unit="" accent={settings.accent} />
        <Kpi label="Trips" value={`${trips.length}`} unit="" accent={settings.accent} />
        <Kpi label="Avg smoothness" value={`${avgSmooth}`} unit="/100" accent={settings.accent} />
        <Kpi label="Top speed" value={`${mpsToDisplay(maxSpeed, settings.units).toFixed(0)}`} unit={unit} accent={settings.accent} />
      </View>

      {trips.length === 0 && <Text style={styles.empty}>No trips yet — your stats appear once you record one.</Text>}

      {settings.dailyGoalKm > 0 && (
        <Card title="Daily goal">
          <View style={styles.goalRow}>
            <ProgressRing
              fraction={dailyGoalProgress(trips, settings.dailyGoalKm)}
              accent={settings.accent}
              centerLabel={`${Math.round(dailyGoalProgress(trips, settings.dailyGoalKm) * 100)}%`}
            />
            <View style={{ gap: 4 }}>
              <Text style={styles.goalText}>
                {metresToDisplay(distanceToday(trips), settings.units).value.toFixed(1)} /{' '}
                {settings.units === 'kmh' ? settings.dailyGoalKm : Math.round(settings.dailyGoalKm * 0.621371)} {dist.unit} today
              </Text>
              <Text style={[styles.goalStreak, { color: settings.accent }]}>
                🔥 {goalStreak(trips, settings.dailyGoalKm)} day streak
              </Text>
            </View>
          </View>
        </Card>
      )}

      {trips.length > 0 && (
        <Card title="Personal bests">
          {(() => {
            const pb = personalBests(trips);
            const pbDist = metresToDisplay(pb.longestDistanceM, settings.units);
            return (
              <View style={styles.grid}>
                <Kpi label="Top speed" value={`${mpsToDisplay(pb.topSpeedMps, settings.units).toFixed(0)}`} unit={unit} accent={settings.accent} />
                <Kpi label="Longest trip" value={`${pbDist.value.toFixed(1)}`} unit={pbDist.unit} accent={settings.accent} />
                <Kpi label="Longest time" value={fmtH(pb.longestDurationMs)} unit="" accent={settings.accent} />
                <Kpi label="Best smoothness" value={`${pb.bestSmoothness}`} unit="/100" accent={settings.accent} />
              </View>
            );
          })()}
        </Card>
      )}

      {settings.inactivityReminderDays > 0 && allTrips.length > 0 && (() => {
        const st = inactivityStatus(allTrips, settings.inactivityReminderDays);
        if (!st.due) return null;
        return (
          <View style={styles.reminder}>
            <Text style={styles.reminderText}>⏰ {st.message}</Text>
          </View>
        );
      })()}

      {allTrips.length > 0 && (() => {
        const sr = streakAtRisk(allTrips);
        const todayKm = distanceToday(allTrips) / 1000;
        const weekKm = rollingDistanceM(allTrips, 7) / 1000;
        const lifeKm = allTrips.reduce((s, t) => s + t.distanceM, 0) / 1000;
        const msgs = [
          sr.atRisk ? `🔥 Don't break your ${sr.currentStreak}-day streak — get a session in today!` : null,
          dailyGoalNudge(todayKm, settings.dailyGoalKm),
          weeklyGoalNudge(weekKm, settings.weeklyGoalKm),
          milestoneNudge(lifeKm),
        ].filter(Boolean) as string[];
        if (msgs.length === 0) return null;
        return (
          <View style={[styles.reminder, { borderColor: settings.accent, backgroundColor: '#0b0f1a' }]}>
            {msgs.map((m, i) => <Text key={i} style={[styles.reminderText, { color: settings.accent }]}>{m}</Text>)}
          </View>
        );
      })()}

      {allTrips.length >= 2 && (() => {
        const cb = comebackDetection(allTrips);
        if (!cb.isComeback) return null;
        return (
          <View style={[styles.reminder, { backgroundColor: '#10241a', borderColor: '#37e6a0' }]}>
            <Text style={[styles.reminderText, { color: '#37e6a0' }]}>🎉 {cb.message}</Text>
          </View>
        );
      })()}

      {(() => {
        const tips = [dailyTip(), ...contextualTips(allTrips)];
        return (
          <Card title="Tips">
            {tips.slice(0, 3).map((t, i) => <Text key={i} style={styles.modeVal}>💡 {t}</Text>)}
          </Card>
        );
      })()}

      {allTrips.length > 0 && (() => {
        const r = weeklyRecap(allTrips);
        if (r.trips === 0) return null;
        const d = metresToDisplay(r.distanceM, settings.units);
        return (
          <Card title="This week's recap">
            <Text style={[styles.modeVal, { fontSize: 15 }]}>
              {r.trips} trips · {d.value.toFixed(1)} {d.unit} · {Math.round(r.movingMs / 60000)} min · {r.elevationGainM} m climb
            </Text>
            {r.bestTrip && <Text style={styles.modeVal}>Best: {r.bestTrip.name || `${metresToDisplay(r.bestTrip.distanceM, settings.units).value.toFixed(1)} ${d.unit}`}</Text>}
            <Text style={[styles.modeVal, { color: r.vsPriorWeekPct >= 0 ? '#37e6a0' : '#ff6b6b' }]}>
              {r.vsPriorWeekPct >= 0 ? '+' : ''}{r.vsPriorWeekPct}% vs the week before
            </Text>
            {settings.weeklyRecapEnabled && (
              <Text style={styles.modeVal}>Next recap: {weekdayName(settings.weeklyRecapDay)} {new Date(nextWeeklyTime(settings.weeklyRecapDay, settings.weeklyRecapHour)).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}</Text>
            )}
          </Card>
        );
      })()}

      {allTrips.length > 0 && (() => {
        const avg = averageTripStats(allTrips);
        const bm = bestMonth(allTrips);
        const bh = busiestStartHour(allTrips);
        const levels = weekIntensityLevels(allTrips);
        const ad = metresToDisplay(avg.distanceM, settings.units);
        const md = metresToDisplay(avg.medianDistanceM, settings.units);
        const hourLabel = bh == null ? '—' : `${((bh + 11) % 12) + 1}${bh < 12 ? 'am' : 'pm'}`;
        return (
          <Card title="Overview">
            <Text style={styles.modeVal}>Typical trip: {ad.value.toFixed(1)} {ad.unit} · {Math.round(avg.durationMs / 60000)} min · median {md.value.toFixed(1)} {md.unit}</Text>
            {bm && <Text style={styles.modeVal}>Best month: {bm.label} ({metresToDisplay(bm.distanceM, settings.units).value.toFixed(0)} {ad.unit})</Text>}
            <Text style={styles.modeVal}>Usually start around {hourLabel}</Text>
            <View style={styles.stripRow}>
              {levels.map((lv, i) => (
                <View key={i} style={[styles.stripDot, { backgroundColor: lv === 0 ? '#1b2233' : settings.accent, opacity: lv === 0 ? 1 : 0.25 + 0.1875 * lv }]} />
              ))}
            </View>
          </Card>
        );
      })()}

      {settings.showRecommendations && allTrips.length > 0 && (() => {
        const recs = buildRecommendations({ summaries: allTrips, gear, body, planned }).slice(0, 4);
        if (recs.length === 0) return null;
        return (
          <Card title="Recommendations">
            {recs.map((r) => {
              const c = r.priority >= 80 ? '#ff6b6b' : r.priority >= 50 ? '#ffb84d' : '#5db4ff';
              return (
                <View key={r.id} style={styles.recRow}>
                  <Text style={[styles.recLabel, { color: c }]}>{r.icon} {r.title}</Text>
                  <Text style={[styles.recVal, { flex: 1, textAlign: 'right' }]} numberOfLines={2}>{r.detail}</Text>
                </View>
              );
            })}
          </Card>
        );
      })()}

      {planned.length > 0 && (() => {
        const adh = planAdherence(planned, allTrips);
        const upcoming = upcomingPlanned(planned, Date.now(), 7);
        const wk = weeklyPlannedKm(planned);
        const c = adh.pct >= 80 ? '#37e6a0' : adh.pct >= 50 ? '#ffb84d' : '#ff6b6b';
        const toggle = async (id: string, done: boolean) => { tap(); await setPlannedDone(id, done); setPlanned(await listPlanned()); };
        return (
          <Card title="Training plan">
            <Text style={[styles.modeVal, { color: c }]}>Adherence {adh.pct}% ({adh.completed}/{adh.total} due){wk > 0 ? ` · ${wk} km planned this week` : ''}</Text>
            {upcoming.length === 0 && <Text style={styles.modeVal}>Nothing scheduled in the next 7 days.</Text>}
            {upcoming.map((p) => {
              const complete = isPlannedComplete(p, allTrips);
              return (
                <Pressable key={p.id} style={styles.recRow} onPress={() => toggle(p.id, !p.done)}>
                  <Text style={[styles.recLabel, complete && { color: '#37e6a0' }]}>{complete ? '✅ ' : '⬜ '}{new Date(p.dateMs).toLocaleDateString(undefined, { weekday: 'short' })} · {p.type}</Text>
                  <Text style={styles.recVal}>{p.targetKm > 0 ? `${metresToDisplay(p.targetKm * 1000, settings.units).value.toFixed(0)} ${dist.unit}` : 'rest'}</Text>
                </Pressable>
              );
            })}
          </Card>
        );
      })()}

      {(() => {
        const preset = RACE_PRESETS_KM[planKmIdx];
        const targetSec = (parseFloat(planMin) || 0) * 60;
        const plan: PlanSplit[] = targetSec > 0
          ? (planNegative ? negativeSplitPlan(preset.km, targetSec, 1) : evenSplitPlan(preset.km, targetSec, 1))
          : [];
        return (
          <Card title="Race plan calculator">
            <View style={styles.periodRow}>
              {RACE_PRESETS_KM.map((r, i) => (
                <Pressable key={r.label} onPress={() => { tap(); setPlanKmIdx(i); }} style={[styles.periodChip, planKmIdx === i && styles.periodOn]}>
                  <Text style={[styles.periodText, planKmIdx === i && styles.periodTextOn]}>{r.label}</Text>
                </Pressable>
              ))}
            </View>
            <View style={styles.goalRow}>
              <Text style={styles.modeVal}>Target (min):</Text>
              <TextInput style={styles.planInput} value={planMin} onChangeText={setPlanMin} keyboardType="decimal-pad" placeholderTextColor="#5b6577" />
              <Pressable onPress={() => { tap(); setPlanNegative((v) => !v); }} style={[styles.periodChip, planNegative && styles.periodOn]}>
                <Text style={[styles.periodText, planNegative && styles.periodTextOn]}>neg-split</Text>
              </Pressable>
            </View>
            {plan.length > 0 && (
              <>
                <Text style={styles.modeVal}>{preset.label} in {formatClock(targetSec)} · {formatPaceMMSS(targetSec / preset.km)}/km avg</Text>
                {plan.slice(0, 12).map((p) => (
                  <View key={p.km} style={styles.recRow}>
                    <Text style={styles.recLabel}>{p.km} km</Text>
                    <Text style={styles.recVal}>{formatClock(p.cumSec)} · {formatPaceMMSS(p.paceSecPerUnit)}/km</Text>
                  </View>
                ))}
                <Pressable style={styles.backupBtn} onPress={() => { tap(); Share.share({ message: formatPlanText(plan, preset.label, 'km') }).catch(() => {}); }}>
                  <Text style={styles.backupText}>Share plan</Text>
                </Pressable>
              </>
            )}
          </Card>
        );
      })()}

      {(() => {
        const preset = RACE_PRESETS_KM[paceKmIdx];
        const raceSec = (parseFloat(paceMin) || 0) * 60;
        if (raceSec <= 0) {
          return (
            <Card title="Training paces">
              <Text style={styles.modeVal}>Enter a recent race to get your training paces.</Text>
            </Card>
          );
        }
        const tp = trainingPaces(preset.km, raceSec);
        const equiv = equivalentRaceTimes(preset.km, raceSec);
        return (
          <Card title="Training paces">
            <Text style={styles.modeVal}>From a recent race:</Text>
            <View style={styles.periodRow}>
              {RACE_PRESETS_KM.map((r, i) => (
                <Pressable key={r.label} onPress={() => { tap(); setPaceKmIdx(i); }} style={[styles.periodChip, paceKmIdx === i && styles.periodOn]}>
                  <Text style={[styles.periodText, paceKmIdx === i && styles.periodTextOn]}>{r.label}</Text>
                </Pressable>
              ))}
            </View>
            <View style={styles.goalRow}>
              <Text style={styles.modeVal}>Time (min):</Text>
              <TextInput style={styles.planInput} value={paceMin} onChangeText={setPaceMin} keyboardType="decimal-pad" placeholderTextColor="#5b6577" />
            </View>
            {ZONE_LABELS.map((z) => (
              <View key={z.key} style={styles.recRow}>
                <Text style={styles.recLabel}>{z.label}</Text>
                <Text style={styles.recVal}>{formatPaceMMSS(tp[z.key])}/km</Text>
              </View>
            ))}
            <Text style={[styles.cardTitle, { marginTop: 6 }]}>Equivalent races</Text>
            {equiv.map((e) => (
              <View key={e.label} style={styles.recRow}>
                <Text style={styles.recLabel}>{e.label}</Text>
                <Text style={styles.recVal}>{formatClock(e.sec)}</Text>
              </View>
            ))}
          </Card>
        );
      })()}

      {customGoals.length > 0 && (() => {
        const sum = summarizeGoals(customGoals, allTrips);
        const unit = (m: CustomGoal['metric']) => (m === 'distance' ? 'km' : m === 'duration' ? 'min' : m === 'elevation' ? 'm' : '');
        return (
          <Card title={`Goals · ${sum.done}/${sum.total} met`}>
            {customGoals.map((g) => {
              const p = goalProgress(g, allTrips);
              const onTrack = goalOnTrack(g, allTrips);
              const color = p.done ? '#37e6a0' : onTrack ? settings.accent : '#ffb84d';
              return (
                <View key={g.id} style={styles.badgeRow}>
                  <View style={styles.badgeHead}>
                    <Text style={styles.badgeTitle}>{p.done ? '✅ ' : ''}{g.name} ({g.period})</Text>
                    <Text style={styles.badgeTier}>{p.current}/{g.target} {unit(g.metric)}</Text>
                  </View>
                  <View style={styles.badgeBar}>
                    <View style={[styles.badgeFill, { width: `${Math.round(p.fraction * 100)}%`, backgroundColor: color }]} />
                  </View>
                  {!p.done && g.period !== 'all' && (
                    <Text style={[styles.badgeTier, { color }]}>{onTrack ? 'on track' : 'behind pace'} · {p.remaining} {unit(g.metric)} to go</Text>
                  )}
                </View>
              );
            })}
          </Card>
        );
      })()}

      {allTrips.length > 0 && (() => {
        const anniv = membershipAnniversary(allTrips);
        const otd = onThisDay(allTrips);
        if (anniv === 0 && otd.length === 0) return null;
        return (
          <Card title="On this day">
            {anniv > 0 && <Text style={[styles.modeVal, { color: settings.accent, fontSize: 15 }]}>🎂 {anniv} year{anniv === 1 ? '' : 's'} since your first trip!</Text>}
            {otd.map((t) => {
              const d = metresToDisplay(t.distanceM, settings.units);
              return (
                <View key={t.id} style={styles.recRow}>
                  <Text style={styles.recLabel}>{new Date(t.startedUtc).getFullYear()} · {t.mode}</Text>
                  <Text style={styles.recVal}>{d.value.toFixed(1)} {d.unit}</Text>
                </View>
              );
            })}
            {otd.length === 0 && <Text style={styles.modeVal}>No past trips on this date — make one today!</Text>}
          </Card>
        );
      })()}

      {allTrips.length > 0 && (() => {
        const yoy = yearOverYear(allTrips);
        if (yoy.thisYearM === 0 && yoy.lastYearM === 0) return null;
        const ty = metresToDisplay(yoy.thisYearM, settings.units);
        const ly = metresToDisplay(yoy.lastYearM, settings.units);
        const days = daysSinceFirstTrip(allTrips);
        return (
          <Card title="Year over year">
            <Text style={styles.modeVal}>
              {ty.value.toFixed(0)} {ty.unit} YTD vs {ly.value.toFixed(0)} {ly.unit} last year ·{' '}
              <Text style={{ color: yoy.deltaPct >= 0 ? '#37e6a0' : '#ff6b6b' }}>{yoy.deltaPct >= 0 ? '+' : ''}{yoy.deltaPct}%</Text>
            </Text>
            {days > 0 && <Text style={styles.modeVal}>{days} days since your first trip</Text>}
          </Card>
        );
      })()}

      {allTrips.length > 0 && (() => {
        const sections = groupFeed(buildActivityFeed(allTrips, settings.feedLength));
        if (sections.length === 0) return null;
        return (
          <Card title="Activity feed">
            {sections.map((sec) => (
              <View key={sec.label}>
                <Text style={[styles.cardTitle, { marginTop: 6 }]}>{sec.label}</Text>
                {sec.items.map((it, i) => (
                  <View key={i} style={styles.recRow}>
                    <Text style={[styles.recLabel, it.kind === 'pr' && { color: '#37e6a0' }, it.kind === 'milestone' && { color: '#b48dff' }]}>{it.icon} {it.title}</Text>
                    <Text style={styles.recVal}>{it.subtitle}</Text>
                  </View>
                ))}
              </View>
            ))}
          </Card>
        );
      })()}

      {allTrips.length > 0 && (() => {
        const today = dayBreakdown(allTrips);
        if (today.trips === 0) return null;
        const td = metresToDisplay(today.distanceM, settings.units);
        return (
          <Card title="Today">
            <Text style={[styles.modeVal, { fontSize: 16 }]}>
              {today.trips} trip{today.trips === 1 ? '' : 's'} · {td.value.toFixed(1)} {td.unit} · {Math.round(today.durationMs / 60000)} min{today.elevationGainM >= 20 ? ` · ${today.elevationGainM} m climb` : ''}
            </Text>
          </Card>
        );
      })()}

      {allTrips.length > 0 && (() => {
        const strip = recentActivityStrip(allTrips, 14);
        const rg = regularityGrade(allTrips);
        const gradeColor = rg.activeWeeks >= 3 ? '#37e6a0' : rg.activeWeeks >= 2 ? '#ffb84d' : '#ff6b6b';
        return (
          <Card title="Recent activity">
            <View style={styles.stripRow}>
              {strip.map((on, i) => (
                <View key={i} style={[styles.stripDot, { backgroundColor: on ? settings.accent : '#1b2233' }]} />
              ))}
            </View>
            <Text style={[styles.modeVal, { color: gradeColor }]}>Regularity {rg.grade} — active {rg.activeWeeks}/4 recent weeks</Text>
          </Card>
        );
      })()}

      {allTrips.length > 0 && (
        <View style={styles.grid}>
          <Kpi label="Active days" value={`${activeDayCount(allTrips)}`} unit="" accent={settings.accent} />
          <Kpi label="Consistency" value={`${consistencyScore(allTrips)}`} unit="/100" accent={settings.accent} />
          <Kpi label="Trips/week" value={`${tripsPerWeek(allTrips)}`} unit="" accent={settings.accent} />
        </View>
      )}

      {allTrips.length > 0 && (() => {
        const mom = monthOverMonth(allTrips);
        if (mom.thisMonthM === 0 && mom.lastMonthM === 0) return null;
        const tm = metresToDisplay(mom.thisMonthM, settings.units);
        const lm = metresToDisplay(mom.lastMonthM, settings.units);
        return (
          <Card title="This month vs last">
            <Text style={styles.modeVal}>
              {tm.value.toFixed(1)} {tm.unit} vs {lm.value.toFixed(1)} {lm.unit} ·{' '}
              <Text style={{ color: mom.deltaPct >= 0 ? '#37e6a0' : '#ff6b6b' }}>{mom.deltaPct >= 0 ? '+' : ''}{mom.deltaPct}%</Text>
            </Text>
          </Card>
        );
      })()}

      {allTrips.length > 0 && (() => {
        const streak = currentAndLongestActiveStreak(allTrips);
        const parts = partOfDayStats(allTrips);
        const busiest = parts.reduce((a, b) => (b.count > a.count ? b : a));
        return (
          <Card title="Streaks & rhythm">
            <View style={styles.grid}>
              <Kpi label="Current streak" value={`${streak.current}`} unit="d" accent={settings.accent} />
              <Kpi label="Longest streak" value={`${streak.longest}`} unit="d" accent={settings.accent} />
              <Kpi label="Trips/active day" value={`${tripDensity(allTrips)}`} unit="" accent={settings.accent} />
            </View>
            <BarChart
              data={parts.map((p) => ({ label: p.part.slice(0, 3), value: p.count }))}
              accent={settings.accent}
              valueFmt={(v) => `${v}`}
            />
            <Text style={styles.modeVal}>Busiest: {busiest.count > 0 ? busiest.part : '—'}</Text>
          </Card>
        );
      })()}

      {allTrips.length > 0 && (() => {
        const fit = fitnessSummary(allTrips);
        const formColor = fit.form > 5 ? '#37e6a0' : fit.form < -10 ? '#ff6b6b' : '#ffb84d';
        const formLabel = fit.form > 5 ? 'fresh' : fit.form < -10 ? 'fatigued' : 'neutral';
        return (
          <Card title="Fitness & form">
            <View style={styles.grid}>
              <Kpi label="Fitness (CTL)" value={`${Math.round(fit.fitness)}`} unit={fit.trendUp ? '↑' : '↓'} accent={settings.accent} />
              <Kpi label="Fatigue (ATL)" value={`${Math.round(fit.fatigue)}`} unit="" accent={settings.accent} />
              <Kpi label="Form (TSB)" value={`${Math.round(fit.form)}`} unit="" accent={formColor} />
            </View>
            <Text style={[styles.modeVal, { color: formColor }]}>You're {formLabel}.</Text>
          </Card>
        );
      })()}

      {allTrips.length > 0 && (() => {
        const f = monthDistanceForecast(allTrips);
        const so = metresToDisplay(f.soFarM, settings.units);
        const proj = metresToDisplay(f.projectedM, settings.units);
        return (
          <Card title="This month">
            <Text style={styles.modeVal}>
              {so.value.toFixed(1)} {so.unit} in {f.daysElapsed}/{f.daysInMonth} days · projected{' '}
              <Text style={{ color: settings.accent }}>{proj.value.toFixed(0)} {proj.unit}</Text>
            </Text>
          </Card>
        );
      })()}

      {monthlyTotals(allTrips).length > 1 && (
        <Card title="Monthly distance">
          <BarChart
            data={monthlyTotals(allTrips).map((m) => ({ label: m.label, value: Math.round(metresToDisplay(m.distanceM, settings.units).value) }))}
            accent={settings.accent}
            valueFmt={(v) => `${v}`}
          />
        </Card>
      )}

      {modeShare(allTrips).length > 0 && (
        <Card title="Distance by mode">
          <BarChart
            data={modeShare(allTrips).map((m) => ({ label: m.mode.slice(0, 4), value: Math.round(m.fraction * 100) }))}
            accent={settings.accent}
            valueFmt={(v) => `${v}%`}
          />
        </Card>
      )}

      {allTrips.length > 0 && (() => {
        const wow = weekOverWeek(allTrips);
        const tw = metresToDisplay(wow.thisWeekM, settings.units);
        const day = mostActiveWeekday(allTrips);
        const dayName = day != null ? ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][day] : '—';
        return (
          <Card title="This week vs last">
            <Text style={styles.modeVal}>
              {tw.value.toFixed(1)} {tw.unit} this week ·{' '}
              <Text style={{ color: wow.deltaPct >= 0 ? '#37e6a0' : '#ff6b6b' }}>
                {wow.deltaPct >= 0 ? '+' : ''}{wow.deltaPct}% vs last
              </Text>
            </Text>
            <Text style={styles.modeVal}>Most active day: {dayName}</Text>
          </Card>
        );
      })()}

      {averagesByMode(trips).length > 0 && (
        <Card title="Averages by mode">
          {averagesByMode(trips).map((m) => {
            const d = metresToDisplay(m.distanceM, settings.units);
            return (
              <View key={m.mode} style={styles.modeRow}>
                <Text style={styles.modeName}>{m.mode}</Text>
                <Text style={styles.modeVal}>
                  {m.count}× · {d.value.toFixed(0)} {d.unit} · avg {mpsToDisplay(m.avgSpeedMps, settings.units).toFixed(0)} {unit}
                </Text>
              </View>
            );
          })}
        </Card>
      )}

      {trips.length > 0 && (
        <Card title="Top trips by distance">
          {topTrips(trips, 'distanceM', 3).map((t, i) => {
            const d = metresToDisplay(t.distanceM, settings.units);
            return (
              <Pressable
                key={t.id}
                style={styles.modeRow}
                onPress={() => { tap(); Share.share({ message: `#${i + 1} trip: ${d.value.toFixed(1)} ${d.unit} on ${new Date(t.startedUtc).toLocaleDateString()} — Millenium Speedometer` }); }}
              >
                <Text style={styles.modeName}>#{i + 1} {t.name || t.mode}</Text>
                <Text style={styles.modeVal}>{d.value.toFixed(1)} {d.unit}  ↗</Text>
              </Pressable>
            );
          })}
        </Card>
      )}

      {dayBars.some((b) => b.value > 0) && (
        <Card title={`Last 7 days (${dist.unit})`}>
          <BarChart
            data={dayBars}
            accent={settings.accent}
            valueFmt={(v) => metresToDisplay(v, settings.units).value.toFixed(1)}
          />
        </Card>
      )}

      {modeBars.length > 0 && (
        <Card title={`Distance by mode (${dist.unit})`}>
          <BarChart
            data={modeBars}
            accent="#37e6a0"
            valueFmt={(v) => metresToDisplay(v, settings.units).value.toFixed(1)}
          />
        </Card>
      )}

      {trips.length > 1 && (
        <Card title={`Avg speed trend (${unit})`}>
          <BarChart
            data={[...trips]
              .sort((a, b) => new Date(a.startedUtc).getTime() - new Date(b.startedUtc).getTime())
              .slice(-12)
              .map((t, i) => ({ label: `${i + 1}`, value: mpsToDisplay(t.avgSpeedMps, settings.units) }))}
            accent="#b48dff"
            valueFmt={(v) => v.toFixed(0)}
          />
        </Card>
      )}

      {allTrips.length > 0 && (
        <View style={styles.grid}>
          <Kpi label="Last 7 days" value={metresToDisplay(rollingDistanceM(allTrips, 7), settings.units).value.toFixed(0)} unit={dist.unit} accent={settings.accent} />
          <Kpi label="Last 30 days" value={metresToDisplay(rollingDistanceM(allTrips, 30), settings.units).value.toFixed(0)} unit={dist.unit} accent={settings.accent} />
        </View>
      )}

      {trips.length > 0 && (
        <Card title="Trips by hour of day">
          <BarChart
            data={tripsByHour(trips).map((c, h) => ({ label: h % 6 === 0 ? `${h}` : '', value: c }))}
            accent="#37e6a0"
            valueFmt={(v) => (v > 0 ? `${v}` : '')}
          />
        </Card>
      )}

      {trips.length > 0 && (
        <Card title="Trips by weekday">
          <BarChart
            data={tripsByWeekday(trips).map((c, d) => ({ label: ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'][d], value: c }))}
            accent="#b48dff"
            valueFmt={(v) => (v > 0 ? `${v}` : '')}
          />
        </Card>
      )}

      {allTrips.length > 0 && (
        <Card title="Activity calendar">
          <CalendarHeatmap trips={allTrips} accent={settings.accent} />
        </Card>
      )}

      {routes.length > 0 && (
        <Card title="Route heatmap">
          <RouteHeatmap routes={routes} />
        </Card>
      )}

      {settings.weeklyGoalKm > 0 && (
        <Card title="Weekly goal">
          <View style={styles.goalRow}>
            <ProgressRing
              fraction={Math.min(1, rollingDistanceM(allTrips, 7) / (settings.weeklyGoalKm * 1000))}
              accent={settings.accent}
              centerLabel={`${Math.round(Math.min(1, rollingDistanceM(allTrips, 7) / (settings.weeklyGoalKm * 1000)) * 100)}%`}
            />
            <Text style={styles.goalText}>
              {metresToDisplay(rollingDistanceM(allTrips, 7), settings.units).value.toFixed(1)} /{' '}
              {settings.units === 'kmh' ? settings.weeklyGoalKm : Math.round(settings.weeklyGoalKm * 0.621371)} {dist.unit} this week
            </Text>
          </View>
        </Card>
      )}

      {settings.yearlyGoalKm > 0 && (() => {
        const yp = yearlyProjection(allTrips, settings.yearlyGoalKm);
        const frac = Math.min(1, yp.soFarKm / settings.yearlyGoalKm);
        const disp = (km: number) => (settings.units === 'kmh' ? km : Math.round(km * 0.621371));
        const recentDailyKm = rollingDistanceM(allTrips, 30) / 1000 / 30;
        const fc = goalCompletionDate(yp.soFarKm, settings.yearlyGoalKm, recentDailyKm);
        return (
          <Card title="Yearly goal">
            <View style={styles.goalRow}>
              <ProgressRing fraction={frac} accent={settings.accent} centerLabel={`${Math.round(frac * 100)}%`} />
              <View style={{ flex: 1 }}>
                <Text style={styles.goalText}>
                  {disp(yp.soFarKm)} / {disp(settings.yearlyGoalKm)} {dist.unit} · projected {disp(yp.projectedKm)}
                </Text>
                <Text style={[styles.modeVal, { color: yp.onTrack ? '#37e6a0' : '#ffb84d' }]}>
                  {yp.onTrack ? 'On track ✓' : `Need ${disp(yp.dailyTargetKm)} ${dist.unit}/day`}
                </Text>
                {fc.etaDateMs != null && !fc.alreadyMet && (
                  <Text style={styles.modeVal}>At current pace: done ~{new Date(fc.etaDateMs).toLocaleDateString()}</Text>
                )}
              </View>
            </View>
          </Card>
        );
      })()}

      {allTrips.length >= 2 && (() => {
        const challenges = suggestChallenges(allTrips);
        return (
          <Card title="Weekly challenges">
            {challenges.map((c) => (
              <View key={c.type} style={styles.badgeRow}>
                <View style={styles.badgeHead}>
                  <Text style={styles.badgeTitle}>{c.done ? '✅ ' : '🎯 '}{c.label}</Text>
                  <Text style={styles.badgeTier}>{c.current}/{c.target}</Text>
                </View>
                <View style={styles.badgeBar}>
                  <View style={[styles.badgeFill, { width: `${Math.round(c.fraction * 100)}%`, backgroundColor: c.done ? '#37e6a0' : settings.accent }]} />
                </View>
              </View>
            ))}
          </Card>
        );
      })()}

      {allTrips.length > 0 && (() => {
        const totalM = allTrips.reduce((s, t) => s + t.distanceM, 0);
        const lp = levelProgress(totalM);
        const disp = (km: number) => (settings.units === 'kmh' ? Math.round(km) : Math.round(km * 0.621371));
        return (
          <Card title="Level">
            <View style={styles.goalRow}>
              <ProgressRing fraction={lp.fraction} accent={settings.accent} centerLabel={`L${lp.level}`} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.goalText, { color: settings.accent }]}>{lp.title}</Text>
                <Text style={styles.modeVal}>
                  {disp(lp.currentKm)} / {disp(lp.nextLevelKm)} {dist.unit} to level {lp.level + 1}
                </Text>
              </View>
            </View>
          </Card>
        );
      })()}

      {routes.length > 0 && (() => {
        const efforts = bestEffortsAcrossTrips(routes).filter((e) => e.sec != null);
        if (efforts.length === 0) return null;
        const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
        return (
          <Card title="Best efforts (recent trips)">
            {efforts.map((e) => (
              <View key={e.label} style={styles.recRow}>
                <Text style={styles.recLabel}>{e.label}</Text>
                <Text style={styles.recVal}>{fmt(e.sec as number)}</Text>
              </View>
            ))}
          </Card>
        );
      })()}

      {allTrips.length >= 3 && (() => {
        const avgs = avgSpeedByWeekday(allTrips);
        if (avgs.every((v) => v === 0)) return null;
        const days = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
        const best = bestWeekday(allTrips);
        return (
          <Card title="Speed by weekday">
            <BarChart
              data={avgs.map((v, i) => ({ label: days[i], value: Math.round(mpsToDisplay(v, settings.units)) }))}
              accent={settings.accent}
              valueFmt={(v) => (v > 0 ? `${v}` : '')}
            />
            {best && <Text style={styles.modeVal}>Fastest on {best.name} ({mpsToDisplay(best.avgMps, settings.units).toFixed(0)} {settings.units === 'kmh' ? 'km/h' : 'mph'})</Text>}
          </Card>
        );
      })()}

      {(() => {
        const modes = MODES.filter((m) => improvementRate(allTrips, m as TransportMode).samples >= 4);
        if (modes.length === 0) return null;
        return (
          <Card title="Improvement">
            {modes.map((m) => {
              const im = improvementRate(allTrips, m as TransportMode);
              const c = im.pctChange > 0 ? '#37e6a0' : im.pctChange < 0 ? '#ff6b6b' : '#9aa5b8';
              return (
                <Text key={m} style={[styles.modeVal, { color: c }]}>
                  {m}: {im.pctChange > 0 ? '+' : ''}{im.pctChange}% avg speed (later vs earlier half)
                </Text>
              );
            })}
          </Card>
        );
      })()}

      {allTrips.length >= 3 && (() => {
        const seasons = distanceBySeason(allTrips);
        if (seasons.every((s) => s.distanceM === 0)) return null;
        return (
          <Card title="Distance by season">
            <BarChart
              data={seasons.map((s) => ({ label: s.season.slice(0, 3), value: Math.round(metresToDisplay(s.distanceM, settings.units).value) }))}
              accent={settings.accent}
              valueFmt={(v) => `${v}`}
            />
          </Card>
        );
      })()}

      {(() => {
        const log = crossedMilestones(allTrips, settings.units === 'kmh' ? 100 : 100);
        if (log.length === 0) return null;
        return (
          <Card title="Milestones reached">
            {log.slice(0, 6).map((m) => (
              <View key={m.km} style={styles.recRow}>
                <Text style={styles.recLabel}>{m.km} km lifetime</Text>
                <Text style={styles.recVal}>{new Date(m.date).toLocaleDateString()}</Text>
              </View>
            ))}
          </Card>
        );
      })()}

      {allTrips.length > 0 && (() => {
        const ma = modeActivity(allTrips);
        const bt = bestTimeOfDay(allTrips);
        if (ma.length === 0) return null;
        return (
          <Card title="By mode">
            {ma.map((m) => {
              const d = metresToDisplay(m.distanceM, settings.units);
              return (
                <View key={m.mode} style={styles.recRow}>
                  <Text style={styles.recLabel}>{m.mode}</Text>
                  <Text style={styles.recVal}>{m.trips} trips · {compactNumber(d.value)} {d.unit}{m.lastUsedMs ? ` · ${relativeTimeLabel(m.lastUsedMs)}` : ''}</Text>
                </View>
              );
            })}
            {bt && <Text style={[styles.modeVal, { marginTop: 6 }]}>Fastest in the {bt.part} ({mpsToDisplay(bt.avgMps, settings.units).toFixed(0)} {settings.units === 'kmh' ? 'km/h' : 'mph'})</Text>}
          </Card>
        );
      })()}

      {allTrips.length >= 3 && (() => {
        const ratio = acwr(allTrips);
        const zone = acwrZone(ratio);
        if (zone === 'none') return null;
        const zoneColor = zone === 'optimal' ? '#37e6a0' : zone === 'detraining' ? '#5db4ff' : zone === 'caution' ? '#ffb84d' : '#ff6b6b';
        const readiness = readinessScore(allTrips);
        const rColor = readiness >= 80 ? '#37e6a0' : readiness >= 60 ? '#5db4ff' : readiness >= 40 ? '#ffb84d' : '#ff6b6b';
        const since = daysSinceLastHard(allTrips);
        const daily = dailyLoadSeries(allTrips, 14);
        const weekly = weeklyLoadSeries(allTrips, 6);
        return (
          <Card title="Training load & readiness">
            <View style={styles.grid}>
              <Kpi label="ACWR" value={`${ratio}`} unit="" accent={zoneColor} />
              <Kpi label="Readiness" value={`${readiness}`} unit="/100" accent={rColor} />
              <Kpi label="Hard (7d)" value={`${hardDaysThisWeek(allTrips)}`} unit="" accent={settings.accent} />
            </View>
            <Text style={[styles.modeVal, { color: zoneColor }]}>Load zone: {zone}</Text>
            <Text style={[styles.modeVal, { color: rColor }]}>{readinessAdvice(readiness)}{since !== Infinity ? ` · ${since}d since last hard` : ''}</Text>
            <Text style={styles.cardTitle}>Daily load (14d)</Text>
            <BarChart data={daily.map((v, i) => ({ label: i === 13 ? 'now' : '', value: Math.round(v) }))} accent={settings.accent} valueFmt={() => ''} />
            <Text style={styles.cardTitle}>Weekly load (6w)</Text>
            <BarChart data={weekly.map((v, i) => ({ label: i === 5 ? 'now' : `${6 - i}w`, value: v }))} accent={settings.accent} valueFmt={(v) => `${v}`} />
          </Card>
        );
      })()}

      {allTrips.length >= 3 && (() => {
        const eb = easyHardRatio(allTrips);
        if (eb.easyPct === 0 && eb.hardPct === 0) return null;
        return (
          <Card title="Easy / hard balance">
            <BarChart
              data={[{ label: 'Easy', value: eb.easyPct }, { label: 'Hard', value: eb.hardPct }]}
              accent={settings.accent}
              valueFmt={(v) => `${v}%`}
            />
            <Text style={[styles.modeVal, { color: eb.polarized ? '#37e6a0' : '#ffb84d' }]}>
              {eb.polarized ? 'Nicely polarized (≈80/20).' : 'Consider more easy volume for an 80/20 split.'}
            </Text>
          </Card>
        );
      })()}

      {allTrips.length >= 3 && (() => {
        const pf = projectedFitness(allTrips);
        const ramp = weeklyVolumeRamp(allTrips);
        return (
          <Card title="Fitness outlook">
            <Text style={styles.modeVal}>
              Fitness {Math.round(pf.currentFitness)} → ~{Math.round(pf.projectedFitness)} in {pf.days} days{' '}
              <Text style={{ color: pf.rising ? '#37e6a0' : '#ff6b6b' }}>({pf.rising ? 'rising' : 'easing'})</Text>
            </Text>
            {ramp.lastWeekKm > 0 && (
              <Text style={[styles.modeVal, { color: ramp.risky ? '#ff6b6b' : '#9aa5b8' }]}>
                Weekly volume {ramp.rampPct >= 0 ? '+' : ''}{ramp.rampPct}%{ramp.risky ? ' ⚠️ ramping fast (>10%)' : ''}
              </Text>
            )}
          </Card>
        );
      })()}

      {(() => {
        const modes = MODES.filter((m) => recencyWeightedAvgSpeed(allTrips, m as TransportMode) > 0);
        if (modes.length === 0) return null;
        return (
          <Card title="Current form (recency-weighted)">
            {modes.map((m) => (
              <Text key={m} style={styles.modeVal}>
                {m}: {mpsToDisplay(recencyWeightedAvgSpeed(allTrips, m as TransportMode), settings.units).toFixed(1)} {settings.units === 'kmh' ? 'km/h' : 'mph'} avg
              </Text>
            ))}
          </Card>
        );
      })()}

      {allTrips.length >= 3 && (() => {
        const plan = generateWeeklyPlan(allTrips);
        const total = plan.reduce((s, p) => s + p.targetKm, 0);
        if (total <= 0) return null;
        const disp = (km: number) => (settings.units === 'kmh' ? km : +(km * 0.621371).toFixed(1));
        const color = (ty: string) => ty === 'long' ? '#b48dff' : ty === 'intervals' ? '#ff6b6b' : ty === 'rest' ? '#5b6577' : '#37e6a0';
        return (
          <Card title="Suggested week">
            {plan.map((p) => (
              <View key={p.day} style={styles.recRow}>
                <Text style={styles.recLabel}>{p.day}</Text>
                <Text style={[styles.recVal, { color: color(p.type) }]}>
                  {p.type}{p.targetKm > 0 ? ` · ${disp(p.targetKm)} ${dist.unit}` : ''}
                </Text>
              </View>
            ))}
          </Card>
        );
      })()}

      {(() => {
        const zones = heartRateZones(settings.userAge, settings.restingHr);
        return (
          <Card title="Heart-rate zones (ref)">
            {zones.map((z) => (
              <View key={z.zone} style={styles.recRow}>
                <Text style={styles.recLabel}>Z{z.zone} {z.label}</Text>
                <Text style={styles.recVal}>{z.lowBpm}–{z.highBpm} bpm</Text>
              </View>
            ))}
          </Card>
        );
      })()}

      {(() => {
        const insights = enjoymentInsights(allTrips);
        const byMode = feelingByMode(allTrips);
        const byDist = feelingByDistanceBand(allTrips);
        if (byMode.length === 0 && byDist.length === 0) return null;
        return (
          <Card title="What you enjoy">
            {insights.map((s, i) => <Text key={i} style={styles.modeVal}>💛 {s}</Text>)}
            {byMode.map((m) => (
              <View key={m.key} style={styles.recRow}>
                <Text style={styles.recLabel}>{m.key}</Text>
                <Text style={styles.recVal}>{'★'.repeat(Math.round(m.avgFeeling))} ({m.avgFeeling}/5)</Text>
              </View>
            ))}
          </Card>
        );
      })()}

      {settings.homeLat != null && settings.homeLon != null && (() => {
        const st = sunTimes(settings.homeLat, settings.homeLon, Date.now());
        if (st.sunriseMs == null || st.sunsetMs == null) return null;
        const clock = (ms: number) => new Date(ms).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
        const gh = goldenHourWindows(st);
        return (
          <Card title="Daylight today">
            <Text style={[styles.modeVal, { fontSize: 15 }]}>🌅 {clock(st.sunriseMs)} · 🌇 {clock(st.sunsetMs)} · {formatHm(daylightLengthMin(st))} daylight</Text>
            {gh.evening && <Text style={styles.modeVal}>Golden hour: {clock(gh.morning!.startMs)}–{clock(gh.morning!.endMs)} & {clock(gh.evening.startMs)}–{clock(gh.evening.endMs)}</Text>}
          </Card>
        );
      })()}

      {Object.keys(recordBook).length > 0 && (() => {
        const order = ['1k', '5k', '10k', 'half', 'maxSpeed', 'distance', 'climb'];
        const keys = order.filter((k) => recordBook[k]);
        const fmtT = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
        const fmtVal = (k: string, v: number) => {
          if (isTimeRecord(k)) return fmtT(v);
          if (k === 'maxSpeed') return `${mpsToDisplay(v, settings.units).toFixed(0)} ${settings.units === 'kmh' ? 'km/h' : 'mph'}`;
          if (k === 'climb') return `${Math.round(v)} m`;
          return `${metresToDisplay(v, settings.units).value.toFixed(1)} ${dist.unit}`;
        };
        return (
          <Card title="Records book">
            {keys.map((k) => (
              <View key={k} style={styles.recRow}>
                <Text style={styles.recLabel}>🏅 {recordLabel(k)}</Text>
                <Text style={styles.recVal}>{fmtVal(k, recordBook[k].value)} · {new Date(recordBook[k].date).toLocaleDateString()}</Text>
              </View>
            ))}
            {prInsights(recordBook).map((line, i) => <Text key={i} style={styles.modeVal}>💡 {line}</Text>)}
            <View style={styles.recExportRow}>
              <Pressable onPress={() => { tap(); Share.share({ message: recordsShareText(recordBook, settings.units) }).catch(() => {}); }}><Text style={styles.collapseBtn}>Share</Text></Pressable>
              <Pressable onPress={() => { tap(); exportRecordsMd(recordBook, settings.units).catch(() => Alert.alert('Export failed')); }}><Text style={styles.collapseBtn}>Export .md</Text></Pressable>
              <Pressable onPress={() => { tap(); exportRecordsCsv(recordBook, settings.units).catch(() => Alert.alert('Export failed')); }}><Text style={styles.collapseBtn}>Export .csv</Text></Pressable>
              {prHistory.length > 0 && (
                <Pressable onPress={() => { tap(); exportPrHistoryCsv(prHistory, settings.units).catch(() => Alert.alert('Export failed')); }}><Text style={styles.collapseBtn}>PR history .csv</Text></Pressable>
              )}
            </View>
          </Card>
        );
      })()}

      {(() => {
        const keys = recordKeysByActivity(prHistory).filter((k) => progressionFor(prHistory, k).length >= 2);
        if (keys.length === 0) return null;
        const sel = keys.includes(prKey) ? prKey : keys[0];
        const events = progressionFor(prHistory, sel);
        const counts = prCountByKey(prHistory);
        const imp = progressionImprovementPct(events);
        const fmt = (k: string, v: number) => {
          if (isTimeRecord(k)) return `${Math.floor(v / 60)}:${String(Math.round(v % 60)).padStart(2, '0')}`;
          if (k === 'maxSpeed') return `${mpsToDisplay(v, settings.units).toFixed(0)}`;
          if (k === 'climb') return `${Math.round(v)}m`;
          return `${metresToDisplay(v, settings.units).value.toFixed(1)}`;
        };
        return (
          <Card title="PR progression">
            <View style={styles.periodRow}>
              {keys.map((k) => (
                <Pressable key={k} onPress={() => { tap(); setPrKey(k); }} style={[styles.periodChip, sel === k && styles.periodOn]}>
                  <Text style={[styles.periodText, sel === k && styles.periodTextOn]}>{recordLabel(k).replace('Fastest ', '')}</Text>
                </Pressable>
              ))}
            </View>
            <BarChart data={events.map((e) => ({ label: '', value: Math.round(e.value) }))} accent={settings.accent} valueFmt={() => ''} />
            <Text style={[styles.modeVal, { color: imp >= 0 ? '#37e6a0' : '#ff6b6b' }]}>
              {recordLabel(sel)}: {fmt(sel, events[0].value)} → {fmt(sel, events[events.length - 1].value)} ({imp >= 0 ? '+' : ''}{imp}% · broken {counts[sel]}×)
            </Text>
          </Card>
        );
      })()}

      {recentFull.length > 0 && (() => {
        const fits = recentFull.map((t) => cpFromTrip(t, settings.riderMassKg)).filter((c): c is NonNullable<typeof c> => !!c);
        if (fits.length === 0) return null;
        const best = fits.reduce((a, b) => (b.cp > a.cp ? b : a));
        // Most-taxing recent ride by W′ depletion.
        const taxing = recentFull
          .map((t) => ({ t, w: wbalFromTrip(t, settings.riderMassKg) }))
          .filter((x): x is { t: typeof x.t; w: NonNullable<typeof x.w> } => !!x.w)
          .sort((a, b) => b.w.depletionPct - a.w.depletionPct)[0];
        return (
          <Card title="Critical power (recent)">
            <View style={styles.grid}>
              <Kpi label="Best CP" value={`${best.cp}`} unit="W" accent={settings.accent} />
              <Kpi label="W′" value={`${(best.wPrime / 1000).toFixed(1)}`} unit="kJ" accent={settings.accent} />
              <Kpi label="Est. FTP" value={`${ftpFromCp(best.cp)}`} unit="W" accent={settings.accent} />
            </View>
            {taxing && (
              <Text style={styles.modeVal}>
                Most taxing: {taxing.t.name || new Date(taxing.t.startedUtc).toLocaleDateString()} — {taxing.w.depletionPct}% W′ used ({wbalLabel(taxing.w.depletionPct)})
              </Text>
            )}
          </Card>
        );
      })()}

      {collections.length > 0 && (
        <Card title="Collections">
          {collections.map((c) => {
            const s = collectionStats(allTrips, c.spec);
            const d = metresToDisplay(s.distanceM, settings.units);
            return (
              <View key={c.id} style={styles.recRow}>
                <Text style={styles.recLabel}>📁 {c.name}</Text>
                <Text style={styles.recVal}>{s.count} · {d.value.toFixed(0)} {d.unit}</Text>
              </View>
            );
          })}
        </Card>
      )}

      {(() => {
        const tags = tagBreakdown(allTrips);
        if (tags.length === 0) return null;
        return (
          <Card title="By tag">
            {tags.slice(0, 6).map((tg) => {
              const d = metresToDisplay(tg.distanceM, settings.units);
              return (
                <View key={tg.tag} style={styles.recRow}>
                  <Text style={styles.recLabel}>#{tg.tag}</Text>
                  <Text style={styles.recVal}>{tg.count} · {d.value.toFixed(1)} {d.unit} · {mpsToDisplay(tg.avgSpeedMps, settings.units).toFixed(0)} {settings.units === 'kmh' ? 'km/h' : 'mph'}</Text>
                </View>
              );
            })}
          </Card>
        );
      })()}

      {(() => {
        const cbm = climbingByMode(allTrips);
        const big = biggestClimbs(allTrips, 3);
        if (cbm.length === 0) return null;
        const totalClimb = cbm.reduce((s, c) => s + c.elevationGainM, 0);
        return (
          <Card title="Climbing">
            <Text style={[styles.modeVal, { fontSize: 15 }]}>{totalClimb.toLocaleString()} m total ascent</Text>
            {cbm.map((c) => <Text key={c.mode} style={styles.modeVal}>{c.mode}: {c.elevationGainM.toLocaleString()} m</Text>)}
            {big.map((b) => (
              <View key={b.id} style={styles.recRow}>
                <Text style={styles.recLabel}>{b.name || new Date(b.startedUtc).toLocaleDateString()}</Text>
                <Text style={styles.recVal}>{b.elevationGainM.toLocaleString()} m</Text>
              </View>
            ))}
          </Card>
        );
      })()}

      {allTrips.length >= 2 && (() => {
        const ww = weekdayVsWeekend(allTrips);
        if (ww.weekday.trips === 0 && ww.weekend.trips === 0) return null;
        return (
          <Card title="Weekday vs weekend">
            <BarChart
              data={[
                { label: 'Wkday', value: Math.round(metresToDisplay(ww.weekday.distanceM, settings.units).value) },
                { label: 'Wkend', value: Math.round(metresToDisplay(ww.weekend.distanceM, settings.units).value) },
              ]}
              accent={settings.accent}
              valueFmt={(v) => `${v}`}
            />
          </Card>
        );
      })()}

      {(() => {
        const facts = funFacts(allTrips);
        if (facts.length === 0) return null;
        return (
          <Card title="Fun facts">
            {facts.map((f, i) => <Text key={i} style={styles.modeVal}>• {f}</Text>)}
          </Card>
        );
      })()}

      {(() => {
        const goal = suggestNextGoal(allTrips);
        if (!goal) return null;
        return (
          <Card title="Next goal">
            <Text style={[styles.modeVal, { fontSize: 15, color: settings.accent }]}>🎯 {goal.label}</Text>
          </Card>
        );
      })()}

      {allTrips.length > 0 && (() => {
        const health = dataHealthScore(allTrips);
        const breakdown = qualityBreakdown(allTrips);
        const flaggedCount = anomalousTrips(allTrips).length;
        const c = health >= 95 ? '#37e6a0' : health >= 80 ? '#ffb84d' : '#ff6b6b';
        return (
          <Card title="Data health">
            <View style={styles.grid}>
              <Kpi label="Health" value={`${health}`} unit="/100" accent={c} />
              <Kpi label="Flagged" value={`${flaggedCount}`} unit="trips" accent={settings.accent} />
            </View>
            {breakdown.map((b) => (
              <View key={b.flag} style={styles.recRow}>
                <Text style={styles.recLabel}>⚠️ {flagLabel(b.flag)}</Text>
                <Text style={styles.recVal}>{b.count}</Text>
              </View>
            ))}
            {flaggedCount > 0 && <Text style={styles.modeVal}>Filter "Flagged" in Trips to review them.</Text>}
          </Card>
        );
      })()}

      {allTrips.length > 0 && (() => {
        const dupes = findDuplicateTrips(allTrips);
        const bytes = estimateStorageBytes(allTrips);
        const gaps = restGaps(allTrips);
        const mb = (bytes / 1048576).toFixed(1);
        return (
          <Card title="Data & habits">
            <Text style={styles.modeVal}>~{mb} MB across {allTrips.length} trips</Text>
            <Text style={styles.modeVal}>Longest break: {gaps.longestGapDays} days · {gaps.restDaysLast30} rest days in last 30</Text>
            {dupes.length > 0 && <Text style={[styles.modeVal, { color: '#ffb84d' }]}>⚠️ {dupes.length} possible duplicate trip{dupes.length === 1 ? '' : 's'}</Text>}
          </Card>
        );
      })()}

      {(() => {
        const byW = speedByWeather(allTrips);
        if (byW.length === 0) return null;
        const best = bestConditions(allTrips);
        return (
          <Card title="Speed by weather">
            <BarChart
              data={byW.map((w) => ({ label: w.key.slice(0, 4), value: Math.round(mpsToDisplay(w.avgMps, settings.units)) }))}
              accent={settings.accent}
              valueFmt={(v) => `${v}`}
            />
            {best && <Text style={styles.modeVal}>Fastest in {best.key} ({mpsToDisplay(best.avgMps, settings.units).toFixed(0)} {settings.units === 'kmh' ? 'km/h' : 'mph'})</Text>}
          </Card>
        );
      })()}

      {(() => {
        const byS = speedBySurface(allTrips);
        const feel = averageFeeling(allTrips);
        if (byS.length === 0 && feel === 0) return null;
        return (
          <Card title="Surface & feel">
            {byS.map((s) => (
              <View key={s.key} style={styles.recRow}>
                <Text style={styles.recLabel}>{s.key}</Text>
                <Text style={styles.recVal}>{mpsToDisplay(s.avgMps, settings.units).toFixed(0)} {settings.units === 'kmh' ? 'km/h' : 'mph'} · {s.trips} trips</Text>
              </View>
            ))}
            {feel > 0 && <Text style={styles.modeVal}>Average feeling: {'★'.repeat(Math.round(feel))} ({feel}/5)</Text>}
          </Card>
        );
      })()}

      {body.length > 0 && (() => {
        const w = latestWeight(body);
        const change = weightChange(body, 30);
        const slope = weightTrendSlope(body);
        const spark = weightSparkline(body, 20);
        const b = bmi(w, settings.heightCm);
        const changeColor = change === 0 ? '#9aa5b8' : change < 0 ? '#37e6a0' : '#ffb84d';
        return (
          <Card title="Body weight">
            <View style={styles.grid}>
              <Kpi label="Latest" value={`${w}`} unit="kg" accent={settings.accent} />
              <Kpi label="30-day" value={`${change >= 0 ? '+' : ''}${change}`} unit="kg" accent={changeColor} />
              {b > 0 && <Kpi label="BMI" value={`${b}`} unit={bmiCategory(b)} accent={settings.accent} />}
            </View>
            {spark.length > 1 && <BarChart data={spark.map((v) => ({ label: '', value: Math.round(v) }))} accent={settings.accent} valueFmt={() => ''} />}
            {slope !== 0 && <Text style={[styles.modeVal, { color: changeColor }]}>Trend: {slope > 0 ? '+' : ''}{slope} kg/week</Text>}
          </Card>
        );
      })()}

      {recentWaypoints.length > 0 && (() => {
        const byKind = waypointsByKind(recentWaypoints);
        return (
          <Card title="Waypoints (recent trips)">
            {byKind.map((w) => (
              <View key={w.kind} style={styles.recRow}>
                <Text style={styles.recLabel}>{waypointIcon(w.kind)} {w.kind}</Text>
                <Text style={styles.recVal}>{w.count}</Text>
              </View>
            ))}
          </Card>
        );
      })()}

      {gear.length > 0 && (() => {
        const rows = gear.map((g) => gearStatus(g, allTrips)).filter((s) => s.trips > 0 || !s.retired);
        if (rows.length === 0) return null;
        return (
          <Card title="Gear">
            {rows.map((s) => {
              const d = metresToDisplay(s.distanceM, settings.units);
              return (
                <View key={s.id} style={styles.badgeRow}>
                  <View style={styles.badgeHead}>
                    <Text style={styles.badgeTitle}>{s.retired ? '🚫 ' : ''}{s.name} · {s.type}</Text>
                    <Text style={styles.badgeTier}>{d.value.toFixed(0)} {d.unit}{s.serviceDue ? ' ⚠️' : ''}</Text>
                  </View>
                  {s.wearPct > 0 && (
                    <View style={styles.badgeBar}>
                      <View style={[styles.badgeFill, { width: `${Math.min(100, Math.round(s.wearPct * 100))}%`, backgroundColor: s.wearPct >= 1 ? '#ff6b6b' : settings.accent }]} />
                    </View>
                  )}
                </View>
              );
            })}
          </Card>
        );
      })()}

      {(() => {
        const load = weeklyRpeLoad(allTrips);
        const avg = averageRpe(allTrips);
        if (load === 0 && avg === 0) return null;
        return (
          <Card title="Perceived effort (RPE)">
            <View style={styles.grid}>
              <Kpi label="Weekly load" value={`${load}`} unit="" accent={settings.accent} />
              <Kpi label="Avg RPE" value={`${avg}`} unit="/10" accent={settings.accent} />
            </View>
          </Card>
        );
      })()}

      {savedRoutes.length > 0 && (() => {
        const opts = { radiusM: settings.routeMatchRadiusM, distTolFrac: 0.15 };
        const fmtT = (ms: number) => { const s = Math.round(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
        // Show every saved route (including ones with no repeat attempts yet) so they can be managed/deleted.
        return (
          <Card title="Route library">
            {savedRoutes.map((r) => {
              const attempts = findRouteAttempts(allTrips, r.signature, opts);
              const pr = routePR(attempts);
              return (
                <View key={r.id} style={styles.recRow}>
                  <Text style={styles.recLabel}>{r.name}</Text>
                  <View style={styles.routeMeta}>
                    <Text style={styles.recVal}>
                      {attempts.length} attempt{attempts.length === 1 ? '' : 's'}{pr ? ` · PR ${fmtT(pr.durationMs)}` : ''}
                    </Text>
                    <Pressable accessibilityRole="button" accessibilityLabel={`Delete route ${r.name}`} onPress={() => { tap(); removeRoute(r.id).then(() => listRoutes().then(setSavedRoutes)); }}>
                      <Text style={styles.routeDelete}>🗑</Text>
                    </Pressable>
                  </View>
                </View>
              );
            })}
          </Card>
        );
      })()}

      {places.length >= 2 && (() => {
        const corridors = commuteCorridors(allTrips, places, settings.placeRadiusM);
        if (corridors.length === 0) return null;
        const clock = (ms: number) => new Date(ms).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
        const now = Date.now();
        const nine = nextDailyArrival(9, 0, now);
        return (
          <Card title="Commute planner">
            {corridors.map((c) => {
              const min = Math.round(c.medianDurationMs / 60000);
              const d = metresToDisplay(c.medianDistanceM, settings.units);
              return (
                <View key={c.key} style={styles.badgeRow}>
                  <View style={styles.badgeHead}>
                    <Text style={styles.badgeTitle}>{c.key}</Text>
                    <Text style={styles.badgeTier}>{min} min · {d.value.toFixed(1)} {d.unit}</Text>
                  </View>
                  <Text style={styles.modeVal}>
                    Leave now → arrive {clock(predictArrivalMs(now, c.medianDurationMs))} · for 9:00 arrival leave {clock(leaveByMs(nine, c.medianDurationMs))}
                  </Text>
                </View>
              );
            })}
          </Card>
        );
      })()}

      {places.length > 0 && (() => {
        const visits = visitsByPlace(allTrips, places, settings.placeRadiusM);
        const commutes = detectCommutes(allTrips, places, settings.placeRadiusM);
        if (visits.length === 0) return null;
        return (
          <Card title="Places & commutes">
            {visits.slice(0, 5).map((v) => (
              <View key={v.name} style={styles.recRow}>
                <Text style={styles.recLabel}>{v.name}</Text>
                <Text style={styles.recVal}>{v.total} visit{v.total === 1 ? '' : 's'} ({v.starts}↗ {v.ends}↘)</Text>
              </View>
            ))}
            {commutes.count > 0 && (
              <Text style={[styles.modeVal, { marginTop: 6 }]}>
                {commutes.count} commute{commutes.count === 1 ? '' : 's'}{commutes.topRoute ? ` · top: ${commutes.topRoute}` : ''}
              </Text>
            )}
          </Card>
        );
      })()}

      {allTrips.length > 0 && (() => {
        const yr = yearInReview(allTrips, new Date().getFullYear());
        if (yr.trips === 0) return null;
        const d = metresToDisplay(yr.distanceM, settings.units);
        const hours = Math.round(yr.durationMs / 3600000);
        return (
          <Card title={`${yr.year} in review`}>
            <View style={styles.grid}>
              <Kpi label={tr(settings.locale, 'common.distance')} value={d.value.toFixed(0)} unit={d.unit} accent={settings.accent} />
              <Kpi label="Trips" value={`${yr.trips}`} unit="" accent={settings.accent} />
              <Kpi label="Time" value={`${hours}`} unit="h" accent={settings.accent} />
              <Kpi label="Active days" value={`${yr.activeDays}`} unit="" accent={settings.accent} />
            </View>
            <Text style={styles.modeVal}>
              Favorite: {yr.favoriteMode ?? '—'} · Busiest: {yr.busiestMonth ?? '—'} · Top {mpsToDisplay(yr.topSpeedMps, settings.units).toFixed(0)} {settings.units === 'kmh' ? 'km/h' : 'mph'}
            </Text>
          </Card>
        );
      })()}

      {settings.weeklyActiveMinGoal > 0 && (() => {
        const mins = weeklyActiveMinutes(allTrips);
        const frac = activeMinutesGoalPct(allTrips, settings.weeklyActiveMinGoal);
        return (
          <Card title="Active minutes">
            <View style={styles.goalRow}>
              <ProgressRing fraction={frac} accent={settings.accent} centerLabel={`${Math.round(frac * 100)}%`} />
              <Text style={styles.goalText}>{mins} / {settings.weeklyActiveMinGoal} min this week</Text>
            </View>
          </Card>
        );
      })()}

      {(() => {
        const hot = tripOfTheWeek(allTrips);
        if (!hot) return null;
        const d = metresToDisplay(hot.distanceM, settings.units);
        return (
          <Card title="Trip of the week ⭐">
            <Text style={styles.modeVal}>
              {hot.name || new Date(hot.startedUtc).toLocaleDateString()} · {d.value.toFixed(1)} {d.unit} · max {mpsToDisplay(hot.maxSpeedMps, settings.units).toFixed(0)} {settings.units === 'kmh' ? 'km/h' : 'mph'}
            </Text>
          </Card>
        );
      })()}

      {(() => {
        const modesWith = MODES.filter((m) => speedTrendSlope(allTrips, m as TransportMode).samples >= 3);
        if (modesWith.length === 0) return null;
        return (
          <Card title="Speed trend">
            {modesWith.map((m) => {
              const tr = speedTrendSlope(allTrips, m as TransportMode);
              const arrow = tr.direction === 'improving' ? '↑' : tr.direction === 'declining' ? '↓' : '→';
              const c = tr.direction === 'improving' ? '#37e6a0' : tr.direction === 'declining' ? '#ff6b6b' : '#9aa5b8';
              return <Text key={m} style={[styles.modeVal, { color: c }]}>{m}: {arrow} {tr.direction} ({tr.samples} trips)</Text>;
            })}
          </Card>
        );
      })()}

      {allTrips.length >= 3 && (() => {
        const m = weekdayHourMatrix(allTrips);
        return (
          <Card title="When you move">
            <View style={{ gap: 3 }}>
              <View style={styles.matrixHeader}>
                <Text style={styles.matrixCorner} />
                {m.cols.map((c) => <Text key={c} style={styles.matrixColLabel}>{c}</Text>)}
              </View>
              {m.counts.map((row, ri) => (
                <View key={ri} style={styles.matrixRow}>
                  <Text style={styles.matrixRowLabel}>{m.rows[ri]}</Text>
                  {row.map((v, ci) => (
                    <View key={ci} style={[styles.matrixCell, { backgroundColor: v === 0 ? '#141a28' : settings.accent, opacity: v === 0 ? 1 : 0.25 + 0.75 * (v / m.max) }]} />
                  ))}
                </View>
              ))}
            </View>
          </Card>
        );
      })()}

      {(() => {
        const preds = racePredictions(allTrips);
        if (preds.length === 0) return null;
        const fmt = (s: number) => {
          const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = Math.round(s % 60);
          return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}` : `${m}:${String(sec).padStart(2, '0')}`;
        };
        return (
          <Card title="Race predictor (from run pace)">
            {preds.map((p) => (
              <View key={p.label} style={styles.recRow}>
                <Text style={styles.recLabel}>{p.label}</Text>
                <Text style={styles.recVal}>{fmt(p.sec)}</Text>
              </View>
            ))}
          </Card>
        );
      })()}

      {(() => {
        const runs = allTrips.filter((t) => t.mode === 'run');
        if (runs.length === 0) return null;
        const bestRun = runs.reduce((a, b) => (b.maxSpeedMps > a.maxSpeedMps ? b : a));
        const vo2 = vo2maxEstimate({ mode: 'run', maxSpeedMps: bestRun.maxSpeedMps } as Trip);
        if (vo2 <= 0) return null;
        const age = fitnessAge(vo2, settings.userAge);
        const diff = settings.userAge - age;
        return (
          <Card title="Fitness age">
            <View style={styles.grid}>
              <Kpi label="VO₂max~" value={`${vo2}`} unit="" accent={settings.accent} />
              <Kpi label="Fitness age" value={`${age}`} unit="" accent={diff >= 0 ? '#37e6a0' : '#ff6b6b'} />
            </View>
            <Text style={[styles.modeVal, { color: diff >= 0 ? '#37e6a0' : '#ff6b6b' }]}>
              {diff > 0 ? `${diff} years younger than your age 🎉` : diff < 0 ? `${-diff} years older — keep training` : 'right on your age'}
            </Text>
          </Card>
        );
      })()}

      {allTrips.length >= 3 && (() => {
        const m = trainingMonotony(allTrips);
        if (m.weeklyLoad <= 0) return null;
        const risk = m.monotony >= 2 ? '#ff6b6b' : m.monotony >= 1.5 ? '#ffb84d' : '#37e6a0';
        return (
          <Card title="Training monotony (7-day)">
            <View style={styles.grid}>
              <Kpi label="Load" value={`${Math.round(m.weeklyLoad)}`} unit="" accent={settings.accent} />
              <Kpi label="Monotony" value={`${m.monotony}`} unit="" accent={risk} />
              <Kpi label="Strain" value={`${m.strain}`} unit="" accent={settings.accent} />
            </View>
            <Text style={[styles.modeVal, { color: risk }]}>
              {m.monotony >= 2 ? 'High monotony — vary your training intensity.' : 'Healthy training variation.'}
            </Text>
          </Card>
        );
      })()}

      {allTrips.length > 0 && (() => {
        const totalM = allTrips.reduce((s, t) => s + t.distanceM, 0);
        const c = convertDistance(totalM);
        return (
          <Card title="Lifetime distance, every way">
            <Text style={styles.modeVal}>{c.km.toLocaleString()} km · {c.mi.toLocaleString()} mi · {c.nmi.toLocaleString()} nmi · ~{c.steps.toLocaleString()} steps</Text>
          </Card>
        );
      })()}

      {(() => {
        const kcal = weeklyActiveCaloriesEst(allTrips, settings.riderMassKg);
        if (kcal <= 0) return null;
        return (
          <Card title="Active calories (7 days)">
            <Text style={[styles.modeVal, { fontSize: 16 }]}>~{kcal.toLocaleString()} kcal burned</Text>
          </Card>
        );
      })()}

      {(() => {
        const typ = typicalSpeedByMode(allTrips);
        const entries = Object.entries(typ);
        if (entries.length === 0) return null;
        return (
          <Card title="Typical pace by mode">
            {entries.map(([m, mps]) => (
              <Text key={m} style={styles.modeVal}>
                {m}: {mpsToDisplay(mps, settings.units).toFixed(0)} {settings.units === 'kmh' ? 'km/h' : 'mph'} typical
              </Text>
            ))}
          </Card>
        );
      })()}

      {(() => {
        const tl = recordTimeline(allTrips);
        if (tl.length === 0) return null;
        const fmt = (e: typeof tl[number]) => {
          if (e.category === 'topSpeed') return `${mpsToDisplay(e.value, settings.units).toFixed(0)} ${settings.units === 'kmh' ? 'km/h' : 'mph'}`;
          if (e.category === 'duration') return `${Math.round(e.value / 3600000)}h`;
          return `${metresToDisplay(e.value, settings.units).value.toFixed(1)} ${e.category === 'climb' ? 'm' : dist.unit}`;
        };
        return (
          <Card title="Record timeline">
            {tl.map((e) => (
              <View key={e.category} style={styles.recRow}>
                <Text style={styles.recLabel}>{e.label}</Text>
                <Text style={styles.recVal}>{fmt(e)} · {new Date(e.date).toLocaleDateString()}</Text>
              </View>
            ))}
          </Card>
        );
      })()}

      {allTrips.length > 0 && (() => {
        const rec = restRecommendation(allTrips);
        const c = rec.status === 'rest' ? '#ff6b6b' : rec.status === 'easy' ? '#ffb84d' : '#37e6a0';
        return (
          <Card title="Today's readiness">
            <Text style={[styles.modeVal, { color: c, fontSize: 15 }]}>{rec.message}</Text>
          </Card>
        );
      })()}

      {(() => {
        const day = bestDistanceDay(allTrips);
        const week = bestDistanceWeek(allTrips);
        if (!day && !week) return null;
        return (
          <Card title="Distance records">
            {day && <Text style={styles.modeVal}>Best day: {metresToDisplay(day.distanceM, settings.units).value.toFixed(1)} {dist.unit} ({day.key}, {day.trips} trip{day.trips === 1 ? '' : 's'})</Text>}
            {week && <Text style={styles.modeVal}>Best week: {metresToDisplay(week.distanceM, settings.units).value.toFixed(1)} {dist.unit} (w/c {week.key})</Text>}
          </Card>
        );
      })()}

      {allTrips.length > 0 && (() => {
        const c = lifetimeCarbon(allTrips);
        const eq = co2Equivalents(c.savedG);
        return (
          <Card title="Carbon footprint">
            <View style={styles.grid}>
              <Kpi label="Emitted" value={`${(c.emittedG / 1000).toFixed(0)}`} unit="kg" accent="#ff6b6b" />
              <Kpi label="Saved" value={`${(c.savedG / 1000).toFixed(0)}`} unit="kg" accent="#37e6a0" />
              <Kpi label="To offset" value={`${c.treesToOffset}`} unit="🌳-yr" accent={settings.accent} />
            </View>
            {c.savedG > 0 && (
              <Text style={styles.modeVal}>
                Saved ≈ {eq.carKm.toLocaleString()} km of driving · {eq.phoneCharges.toLocaleString()} phone charges
              </Text>
            )}
          </Card>
        );
      })()}

      {(() => {
        const entries = journalEntries(allTrips);
        if (entries.length === 0) return null;
        const js = journalStats(allTrips);
        return (
          <Card title="Journal">
            <Text style={styles.modeVal}>
              {js.entries} note{js.entries === 1 ? '' : 's'} · {js.totalWords} word{js.totalWords === 1 ? '' : 's'} · {js.withMood} with mood
            </Text>
            {entries.slice(0, 6).map((t) => (
              <View key={t.id} style={{ marginTop: 8 }}>
                <Text style={styles.modeName}>
                  {moodEmoji(t.feeling) ? `${moodEmoji(t.feeling)} ` : ''}{new Date(t.startedUtc).toLocaleDateString()}{t.name ? ` · ${t.name}` : ''}
                </Text>
                <Text style={styles.modeVal}>{notePreview(t.note, 160)}</Text>
              </View>
            ))}
          </Card>
        );
      })()}

      {allTrips.length > 0 && (
        <Card title="Achievements">
          {evaluateAchievements(allTrips).map((b) => (
            <View key={b.key} style={styles.badgeRow}>
              <View style={styles.badgeHead}>
                <Text style={styles.badgeTitle}>{b.earned ? '🏅 ' : '🔒 '}{b.title}</Text>
                <Text style={styles.badgeTier}>{b.next != null ? `${b.value} / ${b.next}` : `MAX (${b.value})`}</Text>
              </View>
              <View style={styles.badgeBar}>
                <View style={[styles.badgeFill, { width: `${Math.round(b.progress * 100)}%`, backgroundColor: settings.accent }]} />
              </View>
            </View>
          ))}
        </Card>
      )}

      <Card title="Backup">
        <View style={styles.backupRow}>
          <Pressable style={styles.backupBtn} onPress={doBackup}><Text style={styles.backupText}>Export all</Text></Pressable>
          <Pressable style={styles.backupBtn} onPress={doRestore}><Text style={styles.backupText}>Import file</Text></Pressable>
        </View>
        <Pressable
          style={styles.backupBtn}
          onPress={() => { tap(); Share.share({ message: weeklySummaryText(allTrips, settings.units) }).catch(() => {}); }}
        >
          <Text style={styles.backupText}>Share weekly summary</Text>
        </Pressable>
        <Pressable
          style={styles.backupBtn}
          onPress={() => { tap(); exportSummariesCsv(allTrips).catch(() => Alert.alert('Export failed')); }}
        >
          <Text style={styles.backupText}>Export all trips (.csv)</Text>
        </Pressable>
        <Pressable
          style={styles.backupBtn}
          onPress={() => { tap(); Share.share({ message: statsShareText(allTrips, settings.units) }).catch(() => {}); }}
        >
          <Text style={styles.backupText}>Share my stats</Text>
        </Pressable>
        <Pressable
          style={styles.backupBtn}
          onPress={() => { tap(); exportTripsIcs(allTrips, settings.units).catch(() => Alert.alert('Export failed')); }}
        >
          <Text style={styles.backupText}>Export to calendar (.ics)</Text>
        </Pressable>
        <Pressable
          style={styles.backupBtn}
          onPress={async () => {
            tap();
            try {
              const full = await Promise.all(allTrips.slice(0, 100).map((s) => loadTrip(s.id)));
              await exportAllTripsGpx(full.filter((t): t is NonNullable<typeof t> => !!t));
            } catch { Alert.alert('Export failed'); }
          }}
        >
          <Text style={styles.backupText}>Export all trips (.gpx)</Text>
        </Pressable>
        <Pressable style={styles.backupBtn} onPress={() => { tap(); exportMonthlyReport(allTrips, settings.units).catch(() => Alert.alert('Export failed')); }}>
          <Text style={styles.backupText}>Export monthly report (.md)</Text>
        </Pressable>
        <Pressable style={styles.backupBtn} onPress={() => { tap(); shareLifetimeReport(allTrips, settings.units).catch(() => Alert.alert('Export failed')); }}>
          <Text style={styles.backupText}>Export lifetime report (.md)</Text>
        </Pressable>
      </Card>
    </ScrollView>
  );
}

function Kpi({ label, value, unit, accent }: { label: string; value: string; unit: string; accent: string }) {
  return (
    <View style={styles.kpi}>
      <Text style={[styles.kpiValue, { color: accent }]}>
        {value}
        <Text style={styles.kpiUnit}>{unit ? ` ${unit}` : ''}</Text>
      </Text>
      <Text style={styles.kpiLabel}>{label}</Text>
    </View>
  );
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  const { toggle, isCollapsed, register, query, isStarred, toggleStar, starredOnly } = useCollapse();
  useEffect(() => { register(title); }, [title, register]);
  const starred = isStarred(title);
  // Filter out cards that don't match the active search or starred-only view.
  if (query.trim() && !cardMatchesQuery(title, query)) return null;
  if (starredOnly && !starred) return null;
  // When searching, show matched cards expanded regardless of collapse state.
  const collapsed = isCollapsed(title) && !query.trim();
  return (
    <View style={styles.card}>
      <Pressable onPress={() => { tap(); toggle(title); }} style={styles.cardHeader}>
        <Text style={styles.cardTitle}>{title}</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Pressable onPress={() => { tap(); toggleStar(title); }} hitSlop={8}><Text style={styles.cardStar}>{starred ? '★' : '☆'}</Text></Pressable>
          <Text style={styles.cardChevron}>{collapsed ? '▸' : '▾'}</Text>
        </View>
      </Pressable>
      {!collapsed && children}
    </View>
  );
}

function fmtH(ms: number): string {
  const m = Math.round(ms / 60000);
  const h = Math.floor(m / 60);
  return h > 0 ? `${h}h ${m % 60}m` : `${m}m`;
}

const styles = StyleSheet.create({
  container: { padding: 20, gap: 16 },
  h1: { color: '#fff', fontSize: 24, fontWeight: '800' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  kpi: { backgroundColor: '#0b0f1a', borderRadius: 14, padding: 14, minWidth: 100, flexGrow: 1 },
  kpiValue: { fontSize: 24, fontWeight: '800' },
  kpiUnit: { fontSize: 13, fontWeight: '600', color: '#9aa5b8' },
  kpiLabel: { color: '#5b6577', fontSize: 12, marginTop: 4 },
  card: { backgroundColor: '#0b0f1a', borderRadius: 14, padding: 14, gap: 10 },
  cardTitle: { color: '#9aa5b8', fontSize: 13, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5 },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardChevron: { color: '#5b6577', fontSize: 14 },
  cardStar: { color: '#ffb84d', fontSize: 16 },
  searchRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  searchBox: { flex: 1, backgroundColor: '#0b0f1a', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8, color: '#fff', borderWidth: 1, borderColor: '#1b2233' },
  sectionHeader: { color: '#cfd6e4', fontSize: 16, fontWeight: '800', marginTop: 8 },
  empty: { color: '#5b6577', textAlign: 'center', marginTop: 20 },
  goalRow: { flexDirection: 'row', alignItems: 'center', gap: 18 },
  goalText: { color: '#cfd6e4', fontSize: 15, fontWeight: '600' },
  planInput: { backgroundColor: '#0b0f1a', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8, color: '#fff', borderWidth: 1, borderColor: '#1b2233', minWidth: 70 },
  reminder: { backgroundColor: '#2a2410', borderColor: '#ffb84d', borderWidth: 1, borderRadius: 12, padding: 12 },
  reminderText: { color: '#ffce80', fontSize: 14, fontWeight: '600' },
  glance: { flexDirection: 'row', backgroundColor: '#0b0f1a', borderRadius: 14, paddingVertical: 14, justifyContent: 'space-around' },
  glanceItem: { alignItems: 'center' },
  glanceVal: { fontSize: 22, fontWeight: '800' },
  glanceLbl: { color: '#9aa5b8', fontSize: 11, marginTop: 2 },
  stripRow: { flexDirection: 'row', gap: 4, marginBottom: 6 },
  stripDot: { flex: 1, height: 18, borderRadius: 4 },
  matrixHeader: { flexDirection: 'row', alignItems: 'center' },
  matrixCorner: { width: 32 },
  matrixColLabel: { flex: 1, color: '#5b6577', fontSize: 9, textAlign: 'center' },
  matrixRow: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  matrixRowLabel: { width: 32, color: '#9aa5b8', fontSize: 10 },
  matrixCell: { flex: 1, height: 16, borderRadius: 3 },
  recRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 3 },
  recLabel: { color: '#cfd6e4', fontSize: 13 },
  recVal: { color: '#9aa5b8', fontSize: 13 },
  routeMeta: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  routeDelete: { fontSize: 14 },
  badgeRow: { gap: 4, marginBottom: 4 },
  badgeHead: { flexDirection: 'row', justifyContent: 'space-between' },
  badgeTitle: { color: '#cfd6e4', fontSize: 13, fontWeight: '600', flex: 1 },
  badgeTier: { color: '#9aa5b8', fontSize: 12 },
  badgeBar: { height: 6, borderRadius: 3, backgroundColor: '#1b2233', overflow: 'hidden' },
  badgeFill: { height: 6, borderRadius: 3 },
  goalStreak: { fontSize: 14, fontWeight: '700' },
  periodRow: { flexDirection: 'row', gap: 8 },
  collapseRow: { flexDirection: 'row', gap: 16, justifyContent: 'flex-end' },
  recExportRow: { flexDirection: 'row', gap: 16, marginTop: 8 },
  collapseBtn: { color: '#5db4ff', fontSize: 12, fontWeight: '700' },
  periodChip: { flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: 999, borderWidth: 1, borderColor: '#2a3346' },
  periodOn: { backgroundColor: '#5db4ff', borderColor: '#5db4ff' },
  periodText: { color: '#9aa5b8', fontWeight: '700', fontSize: 12, textTransform: 'capitalize' },
  periodTextOn: { color: '#06080f' },
  modeRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 6 },
  modeName: { color: '#cfd6e4', fontSize: 14, fontWeight: '600', textTransform: 'capitalize' },
  modeVal: { color: '#9aa5b8', fontSize: 13 },
  backupRow: { flexDirection: 'row', gap: 12 },
  backupBtn: { flex: 1, padding: 12, alignItems: 'center', borderRadius: 12, borderWidth: 1, borderColor: '#2a3346' },
  backupText: { color: '#5db4ff', fontWeight: '700' },
});
