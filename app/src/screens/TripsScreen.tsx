import React, { useEffect, useState, useCallback, useRef } from 'react';
import { View, Text, StyleSheet, Pressable, ScrollView, Alert, TextInput, Image, Share, Linking } from 'react-native';
import ViewShot, { captureRef } from 'react-native-view-shot';
import * as Sharing from 'expo-sharing';
import * as ImagePicker from 'expo-image-picker';
import { listTrips, loadTrip, deleteTrip, totalDistanceM, saveTrip, updateTripMeta, bulkUpdateTrips, TripSummary } from '../storage/trips';
import { Trip, TransportMode, MODES, WeatherKind, SurfaceKind, WEATHERS, SURFACES } from '../types';
import { metresToDisplay, mpsToDisplay, altitudeToDisplay } from '../trip/geo';
import { useSettings } from '../state/settings';
import { RouteMiniMap } from '../components/RouteMiniMap';
import { SpeedGraph } from '../components/SpeedGraph';
import { ElevationProfile } from '../components/ElevationProfile';
import { tap } from '../utils/haptics';
import { exportTripGpx } from '../trip/gpx';
import { exportTripCsv } from '../trip/csv';
import { importGpxFile } from '../trip/gpxImport';
import { importCsvFile } from '../trip/csv';
import { shareTrip } from '../trip/share';
import { BarChart } from '../components/BarChart';
import { caloriesFor, co2GramsFor, accelTime, movingStoppedSplit, speedHistogram, elevationStats } from '../stats/tripAnalytics';
import { trimRoutePrivacy } from '../trip/privacy';
import { simplifyRoute } from '../trip/simplify';
import { ecoScore, idleFuelLitres } from '../stats/eco';
import { classifyClimb, climbLabel } from '../stats/climb';
import { computeAutoSplits } from '../stats/autoSplits';
import { speedPercentiles } from '../stats/percentiles';
import { stopCount, stopsPerKm } from '../stats/stops';
import { tripFuelLitres, fuelCost } from '../stats/fuel';
import { accelDistribution } from '../stats/accel';
import { mergeTrips } from '../trip/merge';
import { splitTrip } from '../trip/split';
import { exportTripTcx } from '../trip/tcx';
import { exportTripKml } from '../trip/kml';
import { smoothAltitudes } from '../trip/elevationSmooth';
import { difficultyScore } from '../stats/difficulty';
import { bestUnitSec, distancePRs } from '../stats/bestSegment';
import { negativeSplit } from '../stats/negativeSplit';
import { classifyRouteShape } from '../stats/routeShape';
import { paceZones } from '../stats/paceZones';
import { steadinessIndex, gpsJumpCount } from '../stats/quality';
import { averageGradePct } from '../stats/grade';
import { mostSimilar } from '../stats/similarity';
import { usePalette } from '../state/theme';
import { trainingLoad, predictRaceTime } from '../stats/training';
import { elevationAdjustedDistanceM, gradeAdjustedDistanceM, boundingBoxAreaKm2, movingTimePct } from '../stats/distanceMetrics';
import { maxSustainedSpeed, coastingSeconds, averageJerk } from '../stats/effort';
import { fastestForDistanceSec } from '../stats/bestSegment';
import { tripEnergyKJ, vamMetersPerHour, climbRatePerKm } from '../stats/cycling';
import { terrainTime, maxDescentSpeed } from '../stats/terrain';
import { routeEfficiency, turnCount, firstLastSpeedRatio } from '../stats/routeMetrics';
import { co2SavedGrams } from '../stats/compliance';
import { averagePowerW, powerToWeightWkg, normalizedPowerW, caloriesFromPowerKcal } from '../stats/power';
import { speedStdDevMps, recordingGaps, dataCompletenessScore } from '../stats/quality2';
import { altitudeStats } from '../stats/altitude';
import { bearingHistogram } from '../stats/direction';
import { peakAcceleration, longestStopSec } from '../stats/dynamics';
import { powerCurve, estimateFTP } from '../stats/power';
import { splitConsistency, fastestSlowestSplit } from '../stats/splitsAnalysis';
import { speedBandTime } from '../stats/speedBands';
import { harshRatePerKm, fatigueIndex, distanceWeightedAvgSpeed, vo2maxEstimate } from '../stats/effort2';
import { kineticEnergyPeakKJ, averageDecelBeforeStops, medianStopDurationSec } from '../stats/dynamics2';
import { intensityZones, powerZones, variabilityIndex, intensityFactor, trainingStressScore } from '../stats/zones';
import { speedEfficiencyKmPerMJ, paceGrade, epicTier, speedRecoveryAfterStops } from '../stats/efficiency';
import { surgeCount, sprintCount, climbDescentSpeedRatio, stopGoIndex, energyRateKcalPerHour, speedEntropy, timeAboveAvgSpeedPct, flowScore } from '../stats/effort3';
import { tripInsights } from '../stats/insights';
import { speedRegimeSegments, quarterSplits, timeToPeakSpeedSec } from '../stats/segments';
import { corneringIntensity, sufferScore } from '../stats/comfort';
import { tripBadges } from '../stats/tripBadges';
import { exportTripGeoJSON } from '../trip/geojson';
import { gradientBands, descentControlScore } from '../stats/gradient';
import { accelerationScore, brakingScore, movingPaceSecPerKm, driveStyle } from '../stats/driving';
import { treesToOffsetTrip } from '../stats/environment';
import { tripRange } from '../stats/range';
import { tripHilliness, hillinessRank } from '../stats/hilliness';
import { detectIntervals } from '../stats/intervals';
import { speedByGradeBand } from '../stats/elevationSpeed';
import { thirdsSplit } from '../stats/thirdsSplit';
import { rollingSpeedCv } from '../stats/rollingConsistency';
import { requiredPace, goalSplitTimes } from '../stats/goalPace';
import { sinuosityIndex, maxDistanceFromStartM, displacementRatio } from '../stats/geometry';
import { tripReportCard } from '../stats/reportCard';
import { foodEquivalents } from '../stats/equivalents';
import { suggestTags } from '../stats/autotag';
import { effortVsBest } from '../stats/effortRel';
import { listPlaces, SavedPlace } from '../storage/places';
import { tripEndpoints } from '../stats/placeStats';
import { gradeSpeedCorrelation } from '../stats/correlation';
import { speedDeciles } from '../stats/deciles';
import { elevationSparkline, speedSparkline } from '../stats/profile';
import { splitTimesAtMarks } from '../stats/splitTimes';
import { secondHalfTargetMps } from '../stats/pacingCoach';
import { tripHeadline } from '../stats/headline';
import { compareToAverage } from '../stats/comparisons';
import { tripSafetyScore, safetyGrade } from '../stats/safetyScore';
import { nightFraction } from '../stats/nightDriving';
import { speedingDetail } from '../stats/speedingStats';
import { idleTimeMs, excessiveIdle } from '../stats/idling';
import { effectiveLimitMps } from '../trip/speedLimits';
import { parseQuery, buildTripPredicate, describeQuery } from '../stats/query';
import { relativeTimeLabel } from '../utils/relativeTime';
import { compareTrips } from '../stats/tripCompare';
import { detectLapsByStart } from '../stats/lapDetect';
import { tripLegs } from '../stats/tripLegs';
import { cropToMoving, removeGpsSpikes } from '../trip/trim';
import { buildManualTrip } from '../trip/manual';
import { exportTripJson } from '../trip/jsonExport';
import { formatPaceOrSpeed } from '../utils/paceFormat';
import { suggestMerges } from '../trip/mergeSuggest';
import { redactCoordinates } from '../privacy/redact';
import { routeSignature, signatureMatch, findRouteAttempts } from '../routes/signature';
import { attemptLeaderboard, isRoutePR } from '../routes/leaderboard';
import { listRoutes, addRoute, SavedRoute } from '../storage/routes';
import { listGear, Gear } from '../storage/gear';
import { gearDistanceM, gearServiceDue } from '../gear/mileage';
import { waypointDistanceAlongM, waypointIcon } from '../stats/waypoints';
import { lapsFromSplits, lapStats, lapConsistency, negativeSplitLaps } from '../stats/laps';
import { listBodyEntries } from '../storage/bodyLog';
import { effectiveMassKg } from '../body/log';
import { encodePolyline, geoUri, mapUrlForProvider } from '../geo/encode';
import { isAnomalous, tripQualityFlags, flagLabel } from '../quality/anomaly';
import { shareTripReport } from '../report/share';
import { selectionStats } from '../bulk/ops';
import { softDeleteTrip, autoPurgeTrash } from '../storage/trash';
import { addCourse, listCourses } from '../storage/courses';
import { courseLengthM } from '../course/follow';
import { canBuildTemplate, templateFromIntervals } from '../workout/fromTrip';
import { fuelPlan } from '../fuel/reminders';
import { updateRecordBookForTrip } from '../storage/recordBook';
import { hasNote, notePreview, moodEmoji } from '../stats/journal';
import { addTemplate } from '../storage/workoutTemplates';
import { cpFromTrip, predictPower, ftpFromCp, cpReliability } from '../cycling/criticalPower';
import { wbalFromTrip, wbalSparkline, wbalLabel } from '../cycling/wbal';
import { listCollections, SavedCollection } from '../storage/collections';
import { matchesFilter } from '../collections/filter';
import { t as tr } from '../i18n/strings';

type SortKey = 'date' | 'distance' | 'duration' | 'rating';

/** Emoji icon per transport mode for list cards (feature 14). */
function modeIcon(mode: string): string {
  return mode === 'walk' ? '🚶' : mode === 'run' ? '🏃' : mode === 'bike' ? '🚴' : mode === 'vehicle' ? '🚗' : '🧍';
}

/** Trip history with search/filter/sort, editing, export/import, and replay. */
export function TripsScreen() {
  const { settings } = useSettings();
  const palette = usePalette();
  const [trips, setTrips] = useState<TripSummary[]>([]);
  const [total, setTotal] = useState(0);
  const [selected, setSelected] = useState<Trip | null>(null);
  const [query, setQuery] = useState('');
  const [favOnly, setFavOnly] = useState(false);
  const [minRating, setMinRating] = useState(0);
  const [modeFilter, setModeFilter] = useState<TransportMode | null>(null);
  const [sort, setSort] = useState<SortKey>('date');
  const [compareMode, setCompareMode] = useState(false);
  const [selected2, setSelected2] = useState<string[]>([]);
  const [tagFilter, setTagFilter] = useState<string | null>(null);
  const [weatherFilter, setWeatherFilter] = useState<WeatherKind | null>(null);
  const [flaggedOnly, setFlaggedOnly] = useState(false);
  const [journalOnly, setJournalOnly] = useState(false);
  const [collections, setCollections] = useState<SavedCollection[]>([]);
  const [activeCollection, setActiveCollection] = useState<SavedCollection | null>(null);
  useEffect(() => { listCollections().then(setCollections); }, []);
  const [dateRange, setDateRange] = useState<'all' | '7' | '30' | '90'>('all');
  const [selectMode, setSelectMode] = useState(false);
  const [bulkIds, setBulkIds] = useState<string[]>([]);
  const [bulkTag, setBulkTag] = useState('');
  const [showManual, setShowManual] = useState(false);

  const runBulk = async (patch: { mode?: TransportMode; favorite?: boolean }, tagToAdd?: string) => {
    tap();
    await bulkUpdateTrips(bulkIds, patch, tagToAdd);
    setBulkIds([]); setSelectMode(false); setBulkTag('');
    await refresh();
  };
  const [manualKm, setManualKm] = useState('');
  const [manualMin, setManualMin] = useState('');
  const [manualMode, setManualMode] = useState<TransportMode>('run');

  const addManual = async () => {
    const km = parseFloat(manualKm);
    const min = parseFloat(manualMin);
    if (!(km > 0) || !(min > 0)) return Alert.alert('Enter distance & time', 'Both distance and duration must be positive.');
    const metres = km * (settings.units === 'kmh' ? 1000 : 1609.344);
    await saveTrip(buildManualTrip(metres, min * 60000, manualMode));
    setManualKm(''); setManualMin(''); setShowManual(false);
    await refresh();
  };

  const refresh = useCallback(async () => {
    autoPurgeTrash(settings.trashRetentionDays).catch(() => {});
    setTrips(await listTrips());
    setTotal(await totalDistanceM());
  }, [settings.trashRetentionDays]);

  const doMergeSuggested = async (earlierId: string, laterId: string) => {
    const a = await loadTrip(earlierId);
    const b = await loadTrip(laterId);
    if (!a || !b) return;
    const merged = mergeTrips(a, b);
    await saveTrip(merged);
    await deleteTrip(earlierId);
    await deleteTrip(laterId);
    await refresh();
    Alert.alert('Merged', 'Two consecutive trips were combined into one.');
  };

  useEffect(() => {
    refresh();
  }, [refresh]);

  const doImport = async (kind: 'gpx' | 'csv') => {
    try {
      const trip = kind === 'gpx' ? await importGpxFile() : await importCsvFile();
      if (trip) {
        await saveTrip(trip);
        await updateRecordBookForTrip(trip).catch(() => []);
        await refresh();
        Alert.alert('Imported', `Added route with ${trip.route.length} points.`);
      }
    } catch {
      Alert.alert('Import failed', `Could not parse that ${kind.toUpperCase()} file.`);
    }
  };

  const doMerge = async () => {
    tap();
    const [a, b] = await Promise.all([loadTrip(selected2[0]), loadTrip(selected2[1])]);
    if (!a || !b) return;
    const merged = mergeTrips(a, b);
    await saveTrip(merged);
    setCompareMode(false);
    setSelected2([]);
    await refresh();
    Alert.alert('Merged', 'A combined trip was created (originals kept).');
  };

  const onImport = () => {
    tap();
    Alert.alert('Import trip', 'Choose a file format', [
      { text: 'GPX', onPress: () => doImport('gpx') },
      { text: 'CSV', onPress: () => doImport('csv') },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  if (selected) {
    return (
      <TripDetail
        trip={selected}
        units={settings.units}
        accent={settings.accent}
        others={trips}
        onBack={() => setSelected(null)}
        onChanged={async (t) => { setSelected(t); await refresh(); }}
        onDeleted={async () => { setSelected(null); await refresh(); }}
      />
    );
  }

  const odo = metresToDisplay(total, settings.units);
  const allTags = Array.from(new Set(trips.flatMap((t) => t.tags ?? []))).slice(0, 12);
  const parsedQuery = parseQuery(query, { units: settings.units });
  const queryPredicate = buildTripPredicate(parsedQuery);
  const filtered = trips
    .filter((t) => !favOnly || t.favorite)
    .filter((t) => (t.rating ?? 0) >= minRating)
    .filter((t) => !modeFilter || t.mode === modeFilter)
    .filter((t) => !tagFilter || (t.tags ?? []).includes(tagFilter))
    .filter((t) => !weatherFilter || t.weather === weatherFilter)
    .filter((t) => !flaggedOnly || isAnomalous(t))
    .filter((t) => !journalOnly || hasNote(t))
    .filter((t) => !activeCollection || matchesFilter(t, activeCollection.spec))
    .filter((t) => {
      if (dateRange === 'all') return true;
      const days = Number(dateRange);
      return new Date(t.startedUtc).getTime() >= Date.now() - days * 86400000;
    })
    .filter(queryPredicate)
    .sort((a, b) => {
      if (sort === 'distance') return b.distanceM - a.distanceM;
      if (sort === 'duration') return b.durationMs - a.durationMs;
      if (sort === 'rating') return (b.rating ?? 0) - (a.rating ?? 0);
      return new Date(b.startedUtc).getTime() - new Date(a.startedUtc).getTime();
    });

  return (
    <ScrollView style={{ backgroundColor: palette.bg }} contentContainerStyle={[styles.container, settings.density === 'compact' && styles.containerCompact]}>
      <View style={styles.headerRow}>
        <Text style={[styles.h1, { color: palette.text }]}>Trips</Text>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Pressable onPress={() => { tap(); setSelectMode((v) => !v); setBulkIds([]); setCompareMode(false); }} style={styles.importBtn}>
            <Text style={styles.importText}>{selectMode ? 'Done' : 'Select'}</Text>
          </Pressable>
          <Pressable onPress={() => { tap(); setCompareMode((v) => !v); setSelected2([]); setSelectMode(false); }} style={styles.importBtn}>
            <Text style={styles.importText}>{compareMode ? 'Done' : 'Compare'}</Text>
          </Pressable>
          <Pressable onPress={() => { tap(); setShowManual((v) => !v); }} style={styles.importBtn}><Text style={styles.importText}>{showManual ? 'Close' : '+ Manual'}</Text></Pressable>
          <Pressable onPress={onImport} style={styles.importBtn}><Text style={styles.importText}>Import</Text></Pressable>
        </View>
      </View>

      {showManual && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Add a manual trip (e.g. treadmill)</Text>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <TextInput style={[styles.search, { flex: 1 }]} value={manualKm} onChangeText={setManualKm} keyboardType="decimal-pad" placeholder={`Distance (${settings.units === 'kmh' ? 'km' : 'mi'})`} placeholderTextColor="#5b6577" />
            <TextInput style={[styles.search, { flex: 1 }]} value={manualMin} onChangeText={setManualMin} keyboardType="decimal-pad" placeholder="Minutes" placeholderTextColor="#5b6577" />
          </View>
          <View style={styles.filterRow}>
            {MODES.map((m) => (
              <FilterChip key={m} label={m} active={manualMode === m} onPress={() => setManualMode(m as TransportMode)} />
            ))}
          </View>
          <Pressable style={styles.exportBtn} onPress={() => { tap(); addManual(); }}><Text style={styles.exportText}>Add trip</Text></Pressable>
        </View>
      )}

      {!selectMode && !compareMode && (() => {
        const sugg = suggestMerges(trips);
        if (sugg.length === 0) return null;
        const s = sugg[0];
        return (
          <Pressable
            style={[styles.card, { backgroundColor: '#10241a', borderWidth: 1, borderColor: '#37e6a0' }]}
            onPress={() => Alert.alert('Merge trips?', `These two ${'consecutive'} trips are ${s.gapMin} min apart. Combine them?`, [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Merge', onPress: () => doMergeSuggested(s.earlierId, s.laterId) },
            ])}
          >
            <Text style={{ color: '#37e6a0', fontWeight: '700' }}>🔗 {sugg.length} possible split trip(s) to merge — tap to review</Text>
          </Pressable>
        );
      })()}

      {selectMode && bulkIds.length > 0 && (() => {
        const sel = selectionStats(trips, bulkIds);
        const sd = metresToDisplay(sel.distanceM, settings.units);
        return (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>{sel.count} selected · {sd.value.toFixed(1)} {sd.unit} · {fmtDuration(sel.durationMs)}</Text>
            <View style={styles.filterRow}>
              <Pressable style={styles.importBtn} onPress={() => runBulk({ favorite: true })}><Text style={styles.importText}>⭐ Favorite</Text></Pressable>
              <Pressable style={styles.importBtn} onPress={() => runBulk({ favorite: false })}><Text style={styles.importText}>Unfavorite</Text></Pressable>
            </View>
            <Text style={styles.note}>Set mode for all:</Text>
            <View style={styles.filterRow}>
              {MODES.map((m) => (
                <FilterChip key={m} label={m} active={false} onPress={() => runBulk({ mode: m as TransportMode })} />
              ))}
            </View>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TextInput style={[styles.search, { flex: 1 }]} value={bulkTag} onChangeText={setBulkTag} placeholder="Add tag to all" placeholderTextColor="#5b6577" />
              <Pressable style={styles.importBtn} onPress={() => bulkTag.trim() && runBulk({}, bulkTag)}><Text style={styles.importText}>Add</Text></Pressable>
            </View>
            <Pressable
              style={styles.deleteBtn}
              onPress={() => Alert.alert(`Delete ${bulkIds.length} trip(s)?`, '', [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Delete', style: 'destructive', onPress: async () => { tap(); for (const id of bulkIds) await softDeleteTrip(id); setBulkIds([]); setSelectMode(false); await refresh(); } },
              ])}
            >
              <Text style={styles.deleteText}>Delete {bulkIds.length} selected</Text>
            </Pressable>
          </View>
        );
      })()}

      {allTags.length > 0 && (
        <View style={styles.filterRow}>
          {allTags.map((tg) => (
            <FilterChip key={tg} label={`#${tg}`} active={tagFilter === tg} onPress={() => setTagFilter((c) => (c === tg ? null : tg))} />
          ))}
        </View>
      )}

      {trips.some((t) => t.weather) && (
        <View style={styles.filterRow}>
          {WEATHERS.filter((w) => trips.some((t) => t.weather === w)).map((w) => (
            <FilterChip key={w} label={w} active={weatherFilter === w} onPress={() => setWeatherFilter((c) => (c === w ? null : w))} />
          ))}
        </View>
      )}

      {collections.length > 0 && (
        <View style={styles.filterRow}>
          {collections.map((c) => (
            <FilterChip
              key={c.id}
              label={`📁 ${c.name}`}
              active={activeCollection?.id === c.id}
              onPress={() => setActiveCollection((cur) => (cur?.id === c.id ? null : c))}
            />
          ))}
        </View>
      )}

      {compareMode && selected2.length === 2 && (
        <>
          <CompareBar a={trips.find((t) => t.id === selected2[0])!} b={trips.find((t) => t.id === selected2[1])!} units={settings.units} />
          <Pressable style={styles.importBtn} onPress={doMerge}><Text style={[styles.importText, { textAlign: 'center' }]}>Merge these two</Text></Pressable>
        </>
      )}
      {compareMode && selected2.length < 2 && <Text style={styles.note}>Select {2 - selected2.length} trip(s) to compare.</Text>}
      <View style={styles.odo}>
        <Text style={styles.odoValue}>{odo.value.toFixed(1)}</Text>
        <Text style={styles.odoUnit}>{odo.unit} lifetime</Text>
      </View>

      <TextInput
        style={styles.search}
        placeholder="Search — try mode:run dist>10 -tag:commute fav"
        placeholderTextColor="#5b6577"
        value={query}
        onChangeText={setQuery}
        autoCapitalize="none"
        autoCorrect={false}
      />
      {query.trim().length > 0 && (
        <View style={{ marginTop: 6 }}>
          <Text style={styles.queryInfo}>
            {filtered.length} match{filtered.length === 1 ? '' : 'es'}
            {parsedQuery.filters.length > 0 ? ` · ${describeQuery(parsedQuery)}` : ''}
          </Text>
          {parsedQuery.warnings.length > 0 && (
            <Text style={styles.queryWarn}>⚠ {parsedQuery.warnings.join(', ')}</Text>
          )}
        </View>
      )}
      <View style={styles.filterRow}>
        <FilterChip label="⭐ Favorites" active={favOnly} onPress={() => setFavOnly((v) => !v)} />
        <FilterChip label="★ 3+" active={minRating > 0} onPress={() => setMinRating((v) => (v > 0 ? 0 : 3))} />
        <FilterChip label="⚠️ Flagged" active={flaggedOnly} onPress={() => setFlaggedOnly((v) => !v)} />
        <FilterChip label="📝 Journal" active={journalOnly} onPress={() => setJournalOnly((v) => !v)} />
        {MODES.map((m) => (
          <FilterChip key={m} label={m} active={modeFilter === m} onPress={() => setModeFilter((cur) => (cur === m ? null : m))} />
        ))}
      </View>
      <View style={styles.filterRow}>
        {(['date', 'distance', 'duration', 'rating'] as SortKey[]).map((s) => (
          <FilterChip key={s} label={`↓ ${s}`} active={sort === s} onPress={() => setSort(s)} />
        ))}
      </View>
      <View style={styles.filterRow}>
        {(['all', '7', '30', '90'] as const).map((r) => (
          <FilterChip key={r} label={r === 'all' ? 'All time' : `${r}d`} active={dateRange === r} onPress={() => setDateRange(r)} />
        ))}
      </View>

      {filtered.length === 0 && (
        <Text style={styles.empty}>{trips.length === 0 ? 'No trips yet — record one from the Speed tab to see it here.' : 'No matching trips. Try clearing the search or filters.'}</Text>
      )}
      {(() => {
        let lastMonth = '';
        return filtered.map((t) => {
        const d = metresToDisplay(t.distanceM, settings.units);
        const monthKey = new Date(t.startedUtc).toLocaleDateString(undefined, { year: 'numeric', month: 'long' });
        const header = sort === 'date' && monthKey !== lastMonth ? ((lastMonth = monthKey), <Text key={`h-${monthKey}`} style={styles.monthHeader}>{monthKey}</Text>) : null;
        const card = (
          <Pressable
            key={t.id}
            style={[styles.card, ((compareMode && selected2.includes(t.id)) || (selectMode && bulkIds.includes(t.id))) && styles.selChip]}
            onPress={async () => {
              tap();
              if (selectMode) {
                setBulkIds((cur) => (cur.includes(t.id) ? cur.filter((x) => x !== t.id) : [...cur, t.id]));
                return;
              }
              if (compareMode) {
                setSelected2((cur) =>
                  cur.includes(t.id) ? cur.filter((x) => x !== t.id) : cur.length < 2 ? [...cur, t.id] : cur
                );
                return;
              }
              const full = await loadTrip(t.id);
              if (full) setSelected(full);
            }}
          >
            <View style={styles.cardTop}>
              <View style={{ flex: 1, paddingRight: 8 }}>
                <Text style={styles.cardDate}>
                  {modeIcon(t.mode)} {t.favorite ? '⭐ ' : ''}{t.rating ? '★'.repeat(t.rating) + ' ' : ''}{t.name || new Date(t.startedUtc).toLocaleString()}
                </Text>
                <Text style={styles.cardAgo}>{relativeTimeLabel(new Date(t.startedUtc).getTime())}</Text>
              </View>
              <ScoreBadge score={t.smoothnessScore} />
            </View>
            <View style={styles.cardStats}>
              <Stat label={tr(settings.locale, 'common.distance')} value={`${d.value.toFixed(1)} ${d.unit}`} />
              <Stat label={tr(settings.locale, 'common.max')} value={`${mpsToDisplay(t.maxSpeedMps, settings.units).toFixed(0)}`} />
              <Stat label={t.mode === 'walk' || t.mode === 'run' ? (settings.preferPaceForRunWalk ? 'Pace' : 'Avg') : 'Avg'} value={formatPaceOrSpeed(t.avgSpeedMps, t.mode, settings.units, settings.preferPaceForRunWalk)} />
              <Stat label="Time" value={fmtDuration(t.durationMs)} />
              <Stat label="Mode" value={t.mode} />
            </View>
            {hasNote(t) && (
              <Text style={styles.cardNote} numberOfLines={2}>
                {moodEmoji(t.feeling) ? `${moodEmoji(t.feeling)} ` : '📝 '}{notePreview(t.note, 140)}
              </Text>
            )}
          </Pressable>
        );
        return (
          <React.Fragment key={t.id}>
            {header}
            {card}
          </React.Fragment>
        );
        });
      })()}
    </ScrollView>
  );
}

function TripDetail({
  trip,
  units,
  accent,
  others,
  onBack,
  onChanged,
  onDeleted,
}: {
  trip: Trip;
  units: 'kmh' | 'mph';
  accent: string;
  others: TripSummary[];
  onBack: () => void;
  onChanged: (t: Trip) => void;
  onDeleted: () => void;
}) {
  const { settings } = useSettings();
  const palette = usePalette();
  const [name, setName] = useState(trip.name ?? '');
  const [note, setNote] = useState(trip.note ?? '');
  const [tagText, setTagText] = useState((trip.tags ?? []).join(', '));
  const [rating, setRating] = useState(trip.rating ?? 0);
  const [similar, setSimilar] = useState<{ name: string; score: number } | null>(null);
  const [places, setPlaces] = useState<SavedPlace[]>([]);
  const [routes, setRoutes] = useState<SavedRoute[]>([]);
  const [gear, setGear] = useState<Gear[]>([]);
  const [massKg, setMassKg] = useState(settings.riderMassKg);
  useEffect(() => { listBodyEntries().then((b) => setMassKg(effectiveMassKg(b, settings.riderMassKg))); }, [settings.riderMassKg]);
  const [gearId, setGearId] = useState(trip.gearId);
  const [rpe, setRpe] = useState(trip.rpe ?? 0);
  const [weather, setWeather] = useState<WeatherKind | undefined>(trip.weather);
  const [surface, setSurface] = useState<SurfaceKind | undefined>(trip.surface);
  const [feeling, setFeeling] = useState(trip.feeling ?? 0);
  useEffect(() => { listPlaces().then(setPlaces); listRoutes().then(setRoutes); listGear().then(setGear); }, []);

  const setStars = async (n: number) => {
    tap();
    const v = n === rating ? 0 : n; // tapping the current star clears
    setRating(v);
    await updateTripMeta(trip.id, { rating: v || undefined });
    onChanged({ ...trip, rating: v || undefined });
  };

  // Find a similar past route (feature 9): compare against recent trips.
  useEffect(() => {
    let active = true;
    (async () => {
      const recent = (await listTrips()).filter((s) => s.id !== trip.id).slice(0, 12);
      const fulls = (await Promise.all(recent.map((s) => loadTrip(s.id)))).filter((t): t is Trip => !!t);
      const match = mostSimilar(trip, fulls);
      if (active && match) setSimilar({ name: match.trip.name || new Date(match.trip.startedUtc).toLocaleDateString(), score: match.score });
    })();
    return () => {
      active = false;
    };
  }, [trip.id]);
  const [replayIdx, setReplayIdx] = useState<number | null>(null);
  const replayTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const mapShot = useRef<ViewShot>(null);

  useEffect(() => () => { if (replayTimer.current) clearInterval(replayTimer.current); }, []);

  // Apply privacy trim (feature 4) + Douglas–Peucker simplification (feature 10) to exports.
  const home = settings.homeLat != null && settings.homeLon != null ? { lat: settings.homeLat, lon: settings.homeLon } : null;
  const exportRoute = simplifyRoute(trimRoutePrivacy(trip.route, home, settings.privacyRadiusM), 5);
  const shared: Trip = { ...trip, route: exportRoute };

  const saveMapImage = async () => {
    tap();
    try {
      const uri = await captureRef(mapShot, { format: 'png', quality: 0.9 });
      if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(uri, { mimeType: 'image/png' });
    } catch {
      Alert.alert('Could not capture map');
    }
  };

  const onSplit = () => {
    tap();
    const idx = replayIdx ?? Math.floor(trip.route.length / 2);
    const parts = splitTrip(trip, idx);
    if (!parts) return Alert.alert('Cannot split here', 'Pick a point away from the ends (use replay to position).');
    Alert.alert('Split trip?', 'Creates two trips and removes the original.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Split',
        onPress: async () => {
          await saveTrip(parts[0]);
          await saveTrip(parts[1]);
          await deleteTrip(trip.id);
          onDeleted();
        },
      },
    ]);
  };

  const attachPhoto = async () => {
    tap();
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return Alert.alert('Photos permission needed');
    const res = await ImagePicker.launchImageLibraryAsync({ quality: 0.6, mediaTypes: ImagePicker.MediaTypeOptions.Images });
    if (res.canceled || !res.assets?.[0]) return;
    const uri = res.assets[0].uri;
    await updateTripMeta(trip.id, { photoUri: uri });
    onChanged({ ...trip, photoUri: uri });
  };

  const d = metresToDisplay(trip.distanceM, units);
  const byKind = (k: string) => trip.harshEvents.filter((e) => e.kind === k).length;

  const saveMeta = async () => {
    const tags = tagText.split(',').map((s) => s.trim()).filter(Boolean);
    const patch = { name: name.trim() || undefined, note: note.trim() || undefined, tags: tags.length ? tags : undefined };
    await updateTripMeta(trip.id, patch);
    onChanged({ ...trip, ...patch });
  };

  const toggleFav = async () => {
    tap();
    const fav = !trip.favorite;
    await updateTripMeta(trip.id, { favorite: fav });
    onChanged({ ...trip, favorite: fav });
  };

  const toggleReplay = () => {
    tap();
    if (replayTimer.current) {
      clearInterval(replayTimer.current);
      replayTimer.current = null;
      setReplayIdx(null);
      return;
    }
    let i = 0;
    setReplayIdx(0);
    replayTimer.current = setInterval(() => {
      i += Math.max(1, Math.floor(trip.route.length / 80));
      if (i >= trip.route.length) {
        clearInterval(replayTimer.current!);
        replayTimer.current = null;
        setReplayIdx(null);
      } else {
        setReplayIdx(i);
      }
    }, 80);
  };

  return (
    <ScrollView style={{ backgroundColor: palette.bg }} contentContainerStyle={[styles.container, settings.density === 'compact' && styles.containerCompact]}>
      <View style={styles.headerRow}>
        <Pressable onPress={onBack}><Text style={styles.back}>‹ Trips</Text></Pressable>
        <Pressable onPress={toggleFav}><Text style={[styles.star, trip.favorite && { color: '#ffb84d' }]}>{trip.favorite ? '★' : '☆'}</Text></Pressable>
      </View>

      <TextInput style={styles.nameInput} value={name} onChangeText={setName} onBlur={saveMeta} placeholder="Trip name" placeholderTextColor="#5b6577" />
      <Text style={styles.date}>{new Date(trip.startedUtc).toLocaleString()}</Text>
      <Text style={styles.headline}>{tripHeadline(trip, units)}</Text>
      {(() => {
        const summ: TripSummary = { id: trip.id, startedUtc: trip.startedUtc, durationMs: trip.durationMs, distanceM: trip.distanceM, maxSpeedMps: trip.maxSpeedMps, avgSpeedMps: trip.avgSpeedMps, elevationGainM: trip.elevationGainM, mode: trip.mode, smoothnessScore: trip.smoothnessScore };
        const flags = tripQualityFlags(summ);
        return flags.length > 0 ? (
          <Text style={[styles.note, { color: '#ffb84d' }]}>⚠️ Data check: {flags.map(flagLabel).join(', ')}</Text>
        ) : null;
      })()}
      {others.length > 1 && (() => {
        const summ: TripSummary = { id: trip.id, startedUtc: trip.startedUtc, durationMs: trip.durationMs, distanceM: trip.distanceM, maxSpeedMps: trip.maxSpeedMps, avgSpeedMps: trip.avgSpeedMps, elevationGainM: trip.elevationGainM, mode: trip.mode, smoothnessScore: trip.smoothnessScore };
        const cmp = compareToAverage(summ, others);
        const fmt = (p: number) => `${p >= 0 ? '+' : ''}${p}%`;
        return (
          <Text style={styles.note}>
            vs your average: {fmt(cmp.distancePct)} distance · {fmt(cmp.speedPct)} speed · {fmt(cmp.climbPct)} climb
          </Text>
        );
      })()}
      {places.length > 0 && (() => {
        const first = trip.route[0];
        const last = trip.route[trip.route.length - 1];
        if (!first || !last) return null;
        const ep = tripEndpoints(
          { id: trip.id, startedUtc: trip.startedUtc, durationMs: trip.durationMs, distanceM: trip.distanceM, maxSpeedMps: trip.maxSpeedMps, avgSpeedMps: trip.avgSpeedMps, elevationGainM: trip.elevationGainM, mode: trip.mode, smoothnessScore: trip.smoothnessScore, startLat: first.lat, startLon: first.lon, endLat: last.lat, endLon: last.lon },
          places,
          settings.placeRadiusM,
        );
        if (!ep.from && !ep.to) return null;
        return <Text style={styles.date}>{ep.from ?? 'somewhere'} → {ep.to ?? 'somewhere'}</Text>;
      })()}
      <View style={styles.starRow}>
        {[1, 2, 3, 4, 5].map((n) => (
          <Pressable key={n} onPress={() => setStars(n)} hitSlop={6}>
            <Text style={[styles.starBig, n <= rating && { color: '#ffb84d' }]}>{n <= rating ? '★' : '☆'}</Text>
          </Pressable>
        ))}
      </View>

      <ViewShot ref={mapShot} style={{ borderRadius: 14 }}>
        <RouteMiniMap route={trip.route} highlightIndex={replayIdx ?? undefined} colorBySpeed={settings.speedColorRoute} kmMarkers />
      </ViewShot>
      <View style={styles.replayRow}>
        <Pressable onPress={toggleReplay} style={styles.replayBtn}>
          <Text style={styles.replayText}>{replayTimer.current ? '⏹ Stop' : '▶ Replay'}</Text>
        </Pressable>
        <Pressable onPress={saveMapImage} style={styles.replayBtn}>
          <Text style={styles.replayText}>📷 Save image</Text>
        </Pressable>
        <Pressable onPress={attachPhoto} style={styles.replayBtn}>
          <Text style={styles.replayText}>🖼 Add photo</Text>
        </Pressable>
      </View>
      {trip.photoUri && <Image source={{ uri: trip.photoUri }} style={styles.photo} resizeMode="cover" />}

      {similar && <Text style={styles.note}>↺ Similar to “{similar.name}” ({Math.round(similar.score * 100)}% match)</Text>}
      <SpeedGraph route={trip.route} units={units} smooth />
      <ElevationProfile route={trip.route} units={units} />

      <View style={styles.detailStats}>
        <Stat label={tr(settings.locale, 'common.distance')} value={`${d.value.toFixed(2)} ${d.unit}`} />
        <Stat label={tr(settings.locale, 'common.duration')} value={fmtDuration(trip.durationMs)} />
        <Stat label={tr(settings.locale, 'common.max')} value={`${mpsToDisplay(trip.maxSpeedMps, units).toFixed(0)} ${units === 'kmh' ? 'km/h' : 'mph'}`} />
        <Stat label={tr(settings.locale, 'common.avg')} value={`${mpsToDisplay(trip.avgSpeedMps, units).toFixed(0)} ${units === 'kmh' ? 'km/h' : 'mph'}`} />
        <Stat label="Climb" value={`${altitudeToDisplay(trip.elevationGainM, units).value.toFixed(0)} ${altitudeToDisplay(trip.elevationGainM, units).unit}`} />
        <Stat label="Mode" value={trip.mode} />
      </View>

      <View style={styles.scoreCard}>
        <ScoreBadge score={trip.smoothnessScore} large />
        <Text style={styles.scoreText}>
          {byKind('accel')} accel · {byKind('brake')} brake · {byKind('corner')} corner · {byKind('impact')} impact
        </Text>
      </View>

      {(() => {
        const recs = tripBadges(
          { id: trip.id, startedUtc: trip.startedUtc, durationMs: trip.durationMs, distanceM: trip.distanceM, maxSpeedMps: trip.maxSpeedMps, avgSpeedMps: trip.avgSpeedMps, elevationGainM: trip.elevationGainM, mode: trip.mode, smoothnessScore: trip.smoothnessScore },
          others,
        );
        return recs.labels.length > 0 ? (
          <View style={styles.badgeWrap}>
            {recs.labels.map((l) => (
              <View key={l} style={styles.recBadge}><Text style={styles.recBadgeText}>{l}</Text></View>
            ))}
          </View>
        ) : null;
      })()}

      <View style={styles.histCard}>
        <Text style={styles.cardTitle}>Insights</Text>
        {tripInsights(trip).map((line, i) => (
          <Text key={i} style={styles.insight}>• {line}</Text>
        ))}
        <Text style={styles.insight}>
          • Hilliness {tripHilliness(trip)} m/km — hillier than {hillinessRank(
            { id: trip.id, startedUtc: trip.startedUtc, durationMs: trip.durationMs, distanceM: trip.distanceM, maxSpeedMps: trip.maxSpeedMps, avgSpeedMps: trip.avgSpeedMps, elevationGainM: trip.elevationGainM, mode: trip.mode, smoothnessScore: trip.smoothnessScore },
            others,
          )}% of your rides.
        </Text>
      </View>

      {(() => {
        const selfSummary: TripSummary = { id: trip.id, startedUtc: trip.startedUtc, durationMs: trip.durationMs, distanceM: trip.distanceM, maxSpeedMps: trip.maxSpeedMps, avgSpeedMps: trip.avgSpeedMps, elevationGainM: trip.elevationGainM, mode: trip.mode, smoothnessScore: trip.smoothnessScore, startLat: trip.route[0]?.lat, startLon: trip.route[0]?.lon, endLat: trip.route[trip.route.length - 1]?.lat, endLon: trip.route[trip.route.length - 1]?.lon };
        const sig = routeSignature(selfSummary);
        if (!sig) return null;
        const opts = { radiusM: settings.routeMatchRadiusM, distTolFrac: 0.15 };
        const matched = routes.find((r) => signatureMatch(sig, r.signature, opts));
        const pool = [...others.filter((t) => t.id !== trip.id), selfSummary];
        const attempts = matched ? findRouteAttempts(pool, matched.signature, opts) : findRouteAttempts(pool, sig, opts);
        const board = attemptLeaderboard(attempts).slice(0, 5);
        const pr = isRoutePR(selfSummary, attempts);
        const fmtT = (ms: number) => { const s = Math.round(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
        return (
          <View style={styles.histCard}>
            <View style={styles.cardHeaderRow}>
              <Text style={styles.cardTitle}>{matched ? `Route: ${matched.name}` : 'Route'}</Text>
              {!matched && (
                <Pressable onPress={async () => { tap(); await addRoute(trip.name || new Date(trip.startedUtc).toLocaleDateString(), sig); setRoutes(await listRoutes()); }}>
                  <Text style={styles.exportText}>Save as route</Text>
                </Pressable>
              )}
            </View>
            {pr && <Text style={[styles.insight, { color: '#37e6a0' }]}>🏆 New route PR!</Text>}
            <Text style={styles.note}>{attempts.length} attempt(s) of this route</Text>
            {board.map((row) => (
              <View key={row.id} style={styles.lapRow}>
                <Text style={[styles.lapLabel, row.id === trip.id && { color: accent, fontWeight: '700' }]}>#{row.rank} {row.name || new Date(row.startedUtc).toLocaleDateString()}</Text>
                <Text style={styles.lapVal}>{fmtT(row.durationMs)}{row.gapMs > 0 ? ` (+${fmtT(row.gapMs)})` : ''}</Text>
              </View>
            ))}
          </View>
        );
      })()}

      {(
        <View style={styles.histCard}>
          <Text style={styles.cardTitle}>Gear & effort</Text>
          {gear.length > 0 && (
            <View style={styles.badgeWrap}>
              {gear.filter((g) => !g.retired || g.id === gearId).map((g) => (
                <Pressable
                  key={g.id}
                  style={[styles.suggestTag, g.id === gearId && { borderColor: accent }]}
                  onPress={async () => { tap(); const v = g.id === gearId ? undefined : g.id; setGearId(v); await updateTripMeta(trip.id, { gearId: v }); onChanged({ ...trip, gearId: v }); }}
                >
                  <Text style={[styles.suggestTagText, g.id === gearId && { color: accent }]}>{g.id === gearId ? '✓ ' : ''}{g.name}</Text>
                </Pressable>
              ))}
            </View>
          )}
          {gearId && (() => {
            const g = gear.find((x) => x.id === gearId);
            if (!g) return null;
            const { distanceM } = gearDistanceM(g.id, [...others.filter((t) => t.id !== trip.id), { ...trip } as unknown as TripSummary]);
            const svc = gearServiceDue(distanceM, g.serviceIntervalM);
            const dd = metresToDisplay(distanceM, units);
            return (
              <Text style={[styles.insight, svc.due && { color: '#ffb84d' }]}>
                {g.name}: {dd.value.toFixed(0)} {dd.unit} total{svc.due ? ' ⚠️ service due' : ''}
              </Text>
            );
          })()}
          <Text style={[styles.note, { marginTop: 6 }]}>Perceived effort (RPE)</Text>
          <View style={styles.badgeWrap}>
            {[2, 4, 6, 8, 10].map((n) => (
              <Pressable
                key={n}
                style={[styles.suggestTag, rpe === n && { borderColor: accent }]}
                onPress={async () => { tap(); const v = rpe === n ? 0 : n; setRpe(v); await updateTripMeta(trip.id, { rpe: v || undefined }); onChanged({ ...trip, rpe: v || undefined }); }}
              >
                <Text style={[styles.suggestTagText, rpe === n && { color: accent }]}>{n}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      )}

      {trip.waypoints && trip.waypoints.length > 0 && (
        <View style={styles.histCard}>
          <Text style={styles.cardTitle}>Waypoints ({trip.waypoints.length})</Text>
          {trip.waypoints.map((wp, i) => {
            const d = metresToDisplay(waypointDistanceAlongM(trip.route, wp), units);
            return (
              <View key={i} style={styles.lapRow}>
                <Text style={styles.lapLabel}>{waypointIcon(wp.kind)} {wp.kind}{wp.note ? ` — ${wp.note}` : ''}</Text>
                <Text style={styles.lapVal}>{d.value.toFixed(1)} {d.unit}</Text>
              </View>
            );
          })}
        </View>
      )}

      <View style={styles.histCard}>
        <Text style={styles.cardTitle}>Conditions</Text>
        <View style={styles.badgeWrap}>
          {WEATHERS.map((w) => (
            <Pressable
              key={w}
              style={[styles.suggestTag, weather === w && { borderColor: accent }]}
              onPress={async () => { tap(); const v = weather === w ? undefined : w; setWeather(v); await updateTripMeta(trip.id, { weather: v }); onChanged({ ...trip, weather: v }); }}
            >
              <Text style={[styles.suggestTagText, weather === w && { color: accent }]}>{w}</Text>
            </Pressable>
          ))}
        </View>
        <View style={styles.badgeWrap}>
          {SURFACES.map((s) => (
            <Pressable
              key={s}
              style={[styles.suggestTag, surface === s && { borderColor: accent }]}
              onPress={async () => { tap(); const v = surface === s ? undefined : s; setSurface(v); await updateTripMeta(trip.id, { surface: v }); onChanged({ ...trip, surface: v }); }}
            >
              <Text style={[styles.suggestTagText, surface === s && { color: accent }]}>{s}</Text>
            </Pressable>
          ))}
        </View>
        <Text style={[styles.note, { marginTop: 6 }]}>How it felt</Text>
        <View style={styles.badgeWrap}>
          {[1, 2, 3, 4, 5].map((n) => (
            <Pressable
              key={n}
              style={[styles.suggestTag, feeling === n && { borderColor: accent }]}
              onPress={async () => { tap(); const v = feeling === n ? 0 : n; setFeeling(v); await updateTripMeta(trip.id, { feeling: v || undefined }); onChanged({ ...trip, feeling: v || undefined }); }}
            >
              <Text style={[styles.suggestTagText, feeling === n && { color: accent }]}>{'★'.repeat(n)}</Text>
            </Pressable>
          ))}
        </View>
      </View>

      <TripAnalytics trip={trip} units={units} accent={accent} massKg={massKg} />

      {(() => {
        const summ: TripSummary = { id: trip.id, startedUtc: trip.startedUtc, durationMs: trip.durationMs, distanceM: trip.distanceM, maxSpeedMps: trip.maxSpeedMps, avgSpeedMps: trip.avgSpeedMps, elevationGainM: trip.elevationGainM, mode: trip.mode, smoothnessScore: trip.smoothnessScore };
        const ev = effortVsBest(summ, others);
        return (
          <Text style={styles.note}>
            Effort: {ev.pctOfBestAvg}% of your best avg pace · {ev.pctOfBestMax}% of your top speed for {trip.mode}
          </Text>
        );
      })()}

      <TextInput style={styles.noteInput} value={note} onChangeText={setNote} onBlur={saveMeta} placeholder="Notes…" placeholderTextColor="#5b6577" multiline />
      <TextInput style={styles.search} value={tagText} onChangeText={setTagText} onBlur={saveMeta} placeholder="Tags (comma-separated)" placeholderTextColor="#5b6577" />
      {(() => {
        const current = new Set(tagText.split(',').map((s) => s.trim()).filter(Boolean));
        const suggestions = suggestTags(trip).filter((t) => !current.has(t));
        if (suggestions.length === 0) return null;
        return (
          <View style={styles.badgeWrap}>
            {suggestions.map((t) => (
              <Pressable
                key={t}
                style={styles.suggestTag}
                onPress={() => { tap(); const next = [...current, t].join(', '); setTagText(next); updateTripMeta(trip.id, { tags: [...current, t] }); }}
              >
                <Text style={styles.suggestTagText}>+ {t}</Text>
              </Pressable>
            ))}
          </View>
        );
      })()}

      <View style={styles.exportRow}>
        <Pressable style={styles.exportBtn} onPress={() => { tap(); shareTrip(shared, units).catch(() => {}); }}>
          <Text style={styles.exportText}>Share</Text>
        </Pressable>
        <Pressable style={styles.exportBtn} onPress={() => { tap(); exportTripGpx(shared).catch(() => Alert.alert('Export failed')); }}>
          <Text style={styles.exportText}>GPX</Text>
        </Pressable>
        <Pressable style={styles.exportBtn} onPress={() => { tap(); exportTripCsv(shared).catch(() => Alert.alert('Export failed')); }}>
          <Text style={styles.exportText}>CSV</Text>
        </Pressable>
      </View>
      <View style={styles.exportRow}>
        <Pressable style={styles.exportBtn} onPress={() => { tap(); exportTripTcx(shared).catch(() => Alert.alert('Export failed')); }}>
          <Text style={styles.exportText}>TCX</Text>
        </Pressable>
        <Pressable style={styles.exportBtn} onPress={() => { tap(); exportTripKml(shared).catch(() => Alert.alert('Export failed')); }}>
          <Text style={styles.exportText}>KML</Text>
        </Pressable>
        <Pressable style={styles.exportBtn} onPress={() => { tap(); exportTripGeoJSON(shared).catch(() => Alert.alert('Export failed')); }}>
          <Text style={styles.exportText}>GeoJSON</Text>
        </Pressable>
        <Pressable style={styles.exportBtn} onPress={() => { tap(); exportTripJson(shared).catch(() => Alert.alert('Export failed')); }}>
          <Text style={styles.exportText}>JSON</Text>
        </Pressable>
        <Pressable style={styles.exportBtn} onPress={() => { tap(); exportTripJson(redactCoordinates(shared)).catch(() => Alert.alert('Export failed')); }}>
          <Text style={styles.exportText}>JSON (no GPS)</Text>
        </Pressable>
      </View>
      <View style={styles.exportRow}>
        <Pressable
          style={styles.exportBtn}
          onPress={() => {
            tap();
            const url = mapUrlForProvider(settings.mapProvider, trip.route);
            if (url) Share.share({ message: `${trip.name || 'My trip'} — ${url}` }).catch(() => {});
          }}
        >
          <Text style={styles.exportText}>Share map link</Text>
        </Pressable>
        <Pressable
          style={styles.exportBtn}
          onPress={() => {
            tap();
            const p = trip.route[0];
            if (p) Linking.openURL(geoUri(p.lat, p.lon)).catch(() => Alert.alert('No maps app'));
          }}
        >
          <Text style={styles.exportText}>Open in maps</Text>
        </Pressable>
        <Pressable
          style={styles.exportBtn}
          onPress={() => { tap(); Share.share({ message: encodePolyline(trip.route) }).catch(() => {}); }}
        >
          <Text style={styles.exportText}>Polyline</Text>
        </Pressable>
        <Pressable style={styles.exportBtn} onPress={() => { tap(); shareTripReport(shared, units).catch(() => Alert.alert('Export failed')); }}>
          <Text style={styles.exportText}>Report</Text>
        </Pressable>
        <Pressable style={styles.exportBtn} onPress={async () => { tap(); if (trip.route.length < 2) return Alert.alert('No route', 'This trip has no GPS track to follow.'); await addCourse(trip.name || new Date(trip.startedUtc).toLocaleDateString(), trip.route, courseLengthM(trip.route)); Alert.alert('Saved', 'Course saved — set it active in Settings to follow it.'); }}>
          <Text style={styles.exportText}>Course</Text>
        </Pressable>
        <Pressable style={styles.exportBtn} onPress={async () => {
          tap();
          const iv = detectIntervals(trip);
          if (!canBuildTemplate(iv)) return Alert.alert('No intervals', 'No clear interval structure detected in this trip.');
          await addTemplate(templateFromIntervals(trip.name || `Workout ${new Date(trip.startedUtc).toLocaleDateString()}`, iv));
          Alert.alert('Saved', `Template: ${iv.reps}×(${Math.round(iv.avgWorkSec)}s/${Math.round(iv.avgRestSec)}s).`);
        }}>
          <Text style={styles.exportText}>Save intervals</Text>
        </Pressable>
        <Pressable style={styles.exportBtn} onPress={onSplit}>
          <Text style={styles.exportText}>Split</Text>
        </Pressable>
      </View>
      <View style={styles.exportRow}>
        <Pressable
          style={styles.exportBtn}
          onPress={() => {
            tap();
            const edited = { ...cropToMoving(trip), id: trip.id };
            if (edited.route.length === trip.route.length) return Alert.alert('Nothing to crop', 'No idle time at the start or end.');
            Alert.alert('Crop idle ends?', 'Removes stopped time at the start/finish and recomputes stats.', [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Crop', onPress: async () => { await saveTrip(edited); onChanged(edited); } },
            ]);
          }}
        >
          <Text style={styles.exportText}>Crop idle</Text>
        </Pressable>
        <Pressable
          style={styles.exportBtn}
          onPress={() => {
            tap();
            const cleaned = { ...removeGpsSpikes(trip), id: trip.id };
            if (cleaned.route.length === trip.route.length) return Alert.alert('No spikes found', 'No implausible GPS jumps detected.');
            Alert.alert('Clean GPS spikes?', `Removes ${trip.route.length - cleaned.route.length} bad point(s).`, [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Clean', onPress: async () => { await saveTrip(cleaned); onChanged(cleaned); } },
            ]);
          }}
        >
          <Text style={styles.exportText}>Clean GPS</Text>
        </Pressable>
      </View>

      <Pressable
        style={styles.deleteBtn}
        onPress={() =>
          Alert.alert('Delete trip?', '', [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Delete', style: 'destructive', onPress: async () => { await softDeleteTrip(trip.id); onDeleted(); } },
          ])
        }
      >
        <Text style={styles.deleteText}>Delete trip</Text>
      </Pressable>
    </ScrollView>
  );
}

/** Derived trip analytics: histogram, calories, CO₂, 0→60, moving/stopped, splits, overspeed. */
function TripAnalytics({ trip, units, accent, massKg }: { trip: Trip; units: 'kmh' | 'mph'; accent: string; massKg?: number }) {
  const { settings } = useSettings();
  const target = units === 'kmh' ? 100 / 3.6 : 60 / 1.609 / 3.6; // 0→100 km/h or 0→60 mph
  const t0 = accelTime(trip, target);
  const split = movingStoppedSplit(trip);
  const pct = speedPercentiles(trip);
  const fuelL = tripFuelLitres(trip, settings.fuelL100);
  const cost = settings.fuelPricePerL > 0 ? fuelCost(fuelL, settings.fuelPricePerL) : 0;
  const accelBins = accelDistribution(trip).map((b) => ({ label: b.label, value: b.count }));
  const hist = speedHistogram(trip, 20, units).map((b) => ({ label: b.label, value: Math.round(b.seconds) }));
  const cal = caloriesFor(trip, settings.riderMassKg);
  const co2 = co2GramsFor(trip);
  // Smooth GPS altitude noise before computing elevation (feature 7).
  const elev = elevationStats({ ...trip, route: smoothAltitudes(trip.route) });
  const difficulty = difficultyScore(trip);
  const bestKm = bestUnitSec(trip, units === 'kmh' ? 1000 : 1609.344);
  const neg = negativeSplit(trip);
  const shape = classifyRouteShape(trip);
  const prs = distancePRs(trip).filter((p) => p.sec != null);
  const fmtSec = (s: number) => `${Math.floor(s / 60)}:${Math.round(s % 60).toString().padStart(2, '0')}`;
  const steadiness = steadinessIndex(trip);
  const avgGrade = averageGradePct(trip);
  const jumps = gpsJumpCount(trip);
  const pedestrian = trip.mode === 'walk' || trip.mode === 'run';
  const zones = pedestrian ? paceZones(trip).map((z) => ({ label: z.label, value: Math.round(z.seconds) })) : [];
  // Round-11 metrics
  const load = trainingLoad(trip);
  const dist3d = elevationAdjustedDistanceM(trip);
  const gradeAdj = gradeAdjustedDistanceM(trip);
  const area = boundingBoxAreaKm2(trip);
  const movePct = movingTimePct(trip);
  const sustained = maxSustainedSpeed(trip, 30);
  const coast = coastingSeconds(trip);
  const jerk = averageJerk(trip);
  // Riegel race predictions from the fastest 5k (run only).
  const base5k = pedestrian ? fastestForDistanceSec(trip, 5000) : null;
  const racePreds = base5k
    ? [10000, 21097].map((d) => ({ d, sec: predictRaceTime(5000, base5k, d) }))
    : [];
  // Round-12 metrics
  const wheeled = trip.mode === 'bike' || trip.mode === 'vehicle';
  const energyKJ = wheeled ? tripEnergyKJ(trip, settings.riderMassKg) : 0;
  const vam = vamMetersPerHour(trip);
  const climbKm = climbRatePerKm(trip);
  const terr = terrainTime(trip);
  const descMax = maxDescentSpeed(trip);
  const efficiency = routeEfficiency(trip);
  const turns = turnCount(trip);
  const flRatio = firstLastSpeedRatio(trip);
  const co2Saved = co2SavedGrams(trip);
  // Round-13 metrics
  const avgPow = wheeled ? averagePowerW(trip, settings.riderMassKg) : 0;
  const np = wheeled ? normalizedPowerW(trip, settings.riderMassKg) : 0;
  const wkg = trip.mode === 'bike' ? powerToWeightWkg(trip, settings.riderMassKg) : 0;
  const powerKcal = wheeled ? caloriesFromPowerKcal(trip, settings.riderMassKg) : 0;
  const sd = speedStdDevMps(trip);
  const gaps = recordingGaps(trip);
  const completeness = dataCompletenessScore(trip);
  const altS = altitudeStats(trip);
  const peaks = peakAcceleration(trip);
  const longStop = longestStopSec(trip);
  const bearings = bearingHistogram(trip).map((b) => ({ label: b.label, value: Math.round(b.meters) }));
  // Round-14 metrics
  const unitM2 = units === 'kmh' ? 1000 : 1609.344;
  const ftp = trip.mode === 'bike' ? estimateFTP(trip) : 0;
  const pCurve = wheeled ? powerCurve(trip).map((p) => ({ label: p.sec < 60 ? `${p.sec}s` : `${p.sec / 60}m`, value: p.watts })) : [];
  const splitSd = splitConsistency(trip, unitM2);
  const fs = fastestSlowestSplit(trip, unitM2);
  const harshKm = harshRatePerKm(trip);
  const fatigue = fatigueIndex(trip);
  const dwAvg = distanceWeightedAvgSpeed(trip);
  const vo2 = vo2maxEstimate(trip);
  const kePeak = kineticEnergyPeakKJ(trip);
  const decelStop = averageDecelBeforeStops(trip);
  const medStop = medianStopDurationSec(trip);
  const bands = trip.mode === 'vehicle' ? speedBandTime(trip) : null;
  const targetLabel = units === 'kmh' ? '0→100' : '0→60';
  const climb = altitudeToDisplay(elev.gainM, units);
  const drop = altitudeToDisplay(elev.lossM, units);
  const eco = ecoScore(trip);
  const idle = idleFuelLitres(trip);
  const climbCat = classifyClimb(elev.gainM, trip.distanceM);
  const unitM = units === 'kmh' ? 1000 : 1609.344;
  const autoSplits = computeAutoSplits(trip, unitM);
  // Round-15 metrics (mass-aware; prefers latest logged weight when available — round 45)
  const mass = massKg ?? settings.riderMassKg;
  const ftpW = settings.ftpWatts;
  const intZones = intensityZones(trip).map((z) => ({ label: z.label, value: Math.round(z.seconds) }));
  const powZones = wheeled && ftpW > 0 ? powerZones(trip, ftpW, mass).map((z) => ({ label: z.label, value: Math.round(z.seconds) })) : [];
  const vi = wheeled ? variabilityIndex(trip, mass) : 0;
  const ifac = wheeled && ftpW > 0 ? intensityFactor(trip, ftpW, mass) : 0;
  const tss = wheeled && ftpW > 0 ? trainingStressScore(trip, ftpW, mass) : 0;
  const effMJ = wheeled ? speedEfficiencyKmPerMJ(trip, mass) : 0;
  const grade = paceGrade(trip);
  const epic = epicTier(trip);
  const recovery = speedRecoveryAfterStops(trip);
  // Round-16 metrics
  const surges = surgeCount(trip);
  const sprints = sprintCount(trip);
  const cdRatio = climbDescentSpeedRatio(trip);
  const stopGo = stopGoIndex(trip);
  const kcalRate = energyRateKcalPerHour(trip, mass);
  const entropy = speedEntropy(trip);
  const aboveAvg = timeAboveAvgSpeedPct(trip);
  const flow = flowScore(trip);
  // Round-17 metrics
  const regimes = speedRegimeSegments(trip).map((r) => ({ label: r.regime.slice(0, 5), value: Math.round(r.seconds) }));
  const quarters = quarterSplits(trip).map((v, i) => ({ label: `Q${i + 1}`, value: Math.round(mpsToDisplay(v, units)) }));
  const ttp = timeToPeakSpeedSec(trip);
  const corner = corneringIntensity(trip);
  const suffer = sufferScore(trip);
  // Round-18 metrics
  const gradBands = gradientBands(trip).map((g) => ({ label: g.label, value: Math.round(g.seconds) }));
  const descCtrl = descentControlScore(trip);
  const accelSc = accelerationScore(trip);
  const brakeSc = brakingScore(trip);
  const movePace = movingPaceSecPerKm(trip);
  const style = driveStyle(trip);
  const trees = trip.mode === 'vehicle' ? treesToOffsetTrip(trip) : 0;
  const range = trip.mode === 'vehicle' ? tripRange(trip, settings.tankRangeKm) : { usedPct: 0, remainingKm: 0 };
  // Round-20 metrics
  const intervals = detectIntervals(trip);
  const gradeSpeed = speedByGradeBand(trip);
  const thirds = thirdsSplit(trip);
  const rollCv = rollingSpeedCv(trip);
  const thirdsBars = thirds.thirds.map((v, i) => ({ label: `T${i + 1}`, value: Math.round(mpsToDisplay(v, units)) }));
  const distUnitKm = units === 'kmh' ? trip.distanceM / 1000 : trip.distanceM / 1609.344;
  const evenPace = requiredPace(distUnitKm, trip.durationMs / 1000);
  const splitTargets = goalSplitTimes(distUnitKm, trip.durationMs / 1000, 1).slice(0, 8);
  // Round-21 metrics
  const sinuosity = sinuosityIndex(trip);
  const maxFromStart = maxDistanceFromStartM(trip);
  const dispRatio = displacementRatio(trip);
  const card = tripReportCard(trip);
  const food = foodEquivalents(cal);
  // Round-23 metrics
  const gsFit = gradeSpeedCorrelation(trip);
  const deciles = speedDeciles(trip).map((v, i) => ({ label: `${(i + 1) * 10}`, value: Math.round(mpsToDisplay(v, units)) }));
  const speedSpark = speedSparkline(trip).map((v, i) => ({ label: `${i}`, value: Math.round(mpsToDisplay(v, units)) }));
  const splitMarks = splitTimesAtMarks(trip, unitM).slice(0, 12);
  // Round-26 safety metrics
  const safetyLimitMps = effectiveLimitMps(settings.perModeLimits, trip.mode, settings.speedLimitKmh);
  const safety = tripSafetyScore(trip, safetyLimitMps);
  const nightFrac = nightFraction(trip);
  const speeding = speedingDetail(trip, safetyLimitMps);
  const idleMs = idleTimeMs(trip);
  // Round-28 metrics
  const autoLaps = detectLapsByStart(trip, settings.lapRadiusM);
  const legs = tripLegs(trip);

  return (
    <>
      <View style={styles.scoreCard}>
        <Stat label="Eco score" value={`${eco}/100`} />
        <Stat label="Calories" value={`${cal} kcal`} />
        {(() => {
          const fp = fuelPlan(trip.durationMs / 60000, settings.drinkIntervalMin, settings.eatIntervalMin);
          return fp.drinks > 0 ? <Stat label="Fuel target" value={`${fp.drinks}💧 ${fp.eats}🍌 ~${fp.kcal}kcal`} /> : null;
        })()}
        {trip.mode === 'vehicle' && <Stat label="CO₂" value={`${(co2 / 1000).toFixed(2)} kg`} />}
        {trip.mode === 'vehicle' && idle > 0 && <Stat label="Idle fuel" value={`${idle.toFixed(2)} L`} />}
        <Stat label={targetLabel} value={t0 != null ? `${t0.toFixed(1)}s` : '—'} />
        <Stat label="Moving" value={fmtDuration(split.movingMs)} />
        <Stat label="Stopped" value={fmtDuration(split.stoppedMs)} />
        <Stat label="Ascent" value={`${climb.value.toFixed(0)} ${climb.unit}`} />
        <Stat label="Descent" value={`${drop.value.toFixed(0)} ${drop.unit}`} />
        <Stat label="Max grade" value={`${elev.maxGradePct.toFixed(0)}%`} />
        <Stat label="Median" value={`${mpsToDisplay(pct.median, units).toFixed(0)}`} />
        <Stat label="p95 speed" value={`${mpsToDisplay(pct.p95, units).toFixed(0)}`} />
        <Stat label="Stops" value={`${stopCount(trip)} (${stopsPerKm(trip).toFixed(1)}/km)`} />
        {cost > 0 && <Stat label="Fuel cost" value={`${cost.toFixed(2)} (${fuelL.toFixed(1)}L)`} />}
        <Stat label="Difficulty" value={`${difficulty}/100`} />
        <Stat label={`Best ${units === 'kmh' ? 'km' : 'mi'}`} value={bestKm != null ? fmtSec(bestKm) : '—'} />
        <Stat label="Shape" value={shape} />
        <Stat label="Split" value={neg.negative ? 'negative ✓' : 'positive'} />
        <Stat label="Steadiness" value={`${steadiness}/100`} />
        <Stat label="Avg grade" value={`${avgGrade}%`} />
        {jumps > 0 && <Stat label="GPS jumps" value={`${jumps}`} />}
        <Stat label="Load" value={`${load}`} />
        <Stat label="Moving" value={`${movePct}%`} />
        <Stat label="3D dist" value={`${metresToDisplay(dist3d, units).value.toFixed(2)} ${metresToDisplay(0, units).unit}`} />
        <Stat label="Flat-equiv" value={`${metresToDisplay(gradeAdj, units).value.toFixed(2)} ${metresToDisplay(0, units).unit}`} />
        <Stat label="Max 30s" value={`${mpsToDisplay(sustained, units).toFixed(0)}`} />
        <Stat label="Coasting" value={`${coast}s`} />
        <Stat label="Jerk" value={`${jerk}`} />
        <Stat label="Area" value={`${area} km²`} />
        <Stat label="Efficiency" value={`${Math.round(efficiency * 100)}%`} />
        <Stat label="Turns" value={`${turns}`} />
        <Stat label="1st/last" value={`${flRatio}×`} />
        <Stat label="VAM" value={`${vam} m/h`} />
        <Stat label="Climb/km" value={`${climbKm} m`} />
        {wheeled && <Stat label="Energy" value={`${energyKJ} kJ`} />}
        {descMax > 0 && <Stat label="Max desc" value={`${mpsToDisplay(descMax, units).toFixed(0)}`} />}
        {co2Saved > 0 && <Stat label="CO₂ saved" value={`${(co2Saved / 1000).toFixed(2)} kg`} />}
        {wheeled && <Stat label="Avg power" value={`${avgPow} W`} />}
        {wheeled && <Stat label="Norm power" value={`${np} W`} />}
        {wkg > 0 && <Stat label="W/kg" value={`${wkg}`} />}
        {powerKcal > 0 && <Stat label="kcal (power)" value={`${powerKcal}`} />}
        <Stat label="Speed σ" value={`${mpsToDisplay(sd, units).toFixed(1)}`} />
        <Stat label="Completeness" value={`${completeness}%`} />
        {gaps.count > 0 && <Stat label="Gaps" value={`${gaps.count}`} />}
        <Stat label="Peak accel" value={`${peaks.maxAccelMps2}`} />
        <Stat label="Peak brake" value={`${peaks.maxDecelMps2}`} />
        {longStop > 0 && <Stat label="Longest stop" value={`${longStop}s`} />}
        {altS.maxM != null && <Stat label="Alt range" value={`${altitudeToDisplay(altS.maxM, units).value.toFixed(0)}/${altitudeToDisplay(altS.minM as number, units).value.toFixed(0)} ${altitudeToDisplay(0, units).unit}`} />}
        {altS.netM != null && <Stat label="Net elev" value={`${altS.netM > 0 ? '+' : ''}${altitudeToDisplay(altS.netM, units).value.toFixed(0)} ${altitudeToDisplay(0, units).unit}`} />}
      </View>

      <View style={styles.scoreCard}>
        {ftp > 0 && <Stat label="Est. FTP" value={`${ftp} W`} />}
        {vo2 > 0 && <Stat label="VO₂max~" value={`${vo2}`} />}
        <Stat label="Fatigue" value={`${fatigue}%`} />
        <Stat label="Harsh/km" value={`${harshKm}`} />
        <Stat label="Dist-wtd avg" value={`${mpsToDisplay(dwAvg, units).toFixed(0)}`} />
        <Stat label="KE peak" value={`${kePeak} kJ`} />
        {decelStop > 0 && <Stat label="Decel→stop" value={`${decelStop}`} />}
        {medStop > 0 && <Stat label="Median stop" value={`${medStop}s`} />}
        {splitSd > 0 && <Stat label="Split σ" value={`${splitSd}s`} />}
        {fs.fastestIndex != null && <Stat label="Fast/slow split" value={`#${fs.fastestIndex}/#${fs.slowestIndex}`} />}
        <Stat label="Pace grade" value={grade} />
        {epic !== 'none' && <Stat label="Epic" value={epic === 'epic' ? 'EPIC 🏔️' : 'Big day'} />}
        {recovery > 0 && <Stat label="Recovery" value={`${recovery}s`} />}
        {vi > 0 && <Stat label="Variability" value={`${vi}`} />}
        {ifac > 0 && <Stat label="Intensity" value={`${ifac}`} />}
        {tss > 0 && <Stat label="TSS" value={`${tss}`} />}
        {effMJ > 0 && <Stat label="km/MJ" value={`${effMJ}`} />}
        <Stat label="Flow" value={`${flow}/100`} />
        <Stat label="Predictability" value={`${entropy}/100`} />
        <Stat label="Above avg" value={`${aboveAvg}%`} />
        {surges > 0 && <Stat label="Surges" value={`${surges}`} />}
        {sprints > 0 && <Stat label="Sprints" value={`${sprints}`} />}
        {stopGo > 0 && <Stat label="Stop-go/km" value={`${stopGo}`} />}
        {cdRatio > 0 && <Stat label="Up/down spd" value={`${cdRatio}×`} />}
        {kcalRate > 0 && <Stat label="kcal/h" value={`${kcalRate}`} />}
        <Stat label="Suffer" value={`${suffer}/100`} />
        <Stat label="Time→peak" value={`${ttp}s`} />
        {corner > 0 && <Stat label="Cornering" value={`${corner}/100`} />}
        <Stat label="Drive style" value={style} />
        <Stat label="Consistency" value={`${rollCv}/100`} />
        <Stat label="Pacing" value={thirds.shape} />
        {gradeSpeed.uphillMps > 0 && <Stat label="Uphill spd" value={`${mpsToDisplay(gradeSpeed.uphillMps, units).toFixed(0)}`} />}
        {gradeSpeed.downhillMps > 0 && <Stat label="Downhill spd" value={`${mpsToDisplay(gradeSpeed.downhillMps, units).toFixed(0)}`} />}
        {intervals.reps > 0 && <Stat label="Intervals" value={`${intervals.reps} reps`} />}
        {intervals.reps > 0 && <Stat label="Work/rest" value={`${intervals.avgWorkSec}s / ${intervals.avgRestSec}s`} />}
        <Stat label="Report" value={`${card.grade} (${card.overall})`} />
        <Stat label="Safety" value={`${safetyGrade(safety)} (${safety})`} />
        {nightFrac > 0 && <Stat label="Night" value={`${Math.round(nightFrac * 100)}%`} />}
        {speeding.timeOverMs > 0 && <Stat label="Over limit" value={`${fmtDuration(speeding.timeOverMs)}`} />}
        {speeding.maxOverMps > 0 && <Stat label="Max over" value={`+${mpsToDisplay(speeding.maxOverMps, units).toFixed(0)}`} />}
        {idleMs > 5000 && <Stat label="Idle" value={`${fmtDuration(idleMs)}${excessiveIdle(trip) ? ' ⚠️' : ''}`} />}
        <Stat label="Curviness" value={`${sinuosity}×`} />
        <Stat label="Max from start" value={`${metresToDisplay(maxFromStart, units).value.toFixed(1)} ${metresToDisplay(0, units).unit}`} />
        <Stat label="Shape" value={dispRatio < 0.2 ? 'loop' : dispRatio > 0.7 ? 'point-to-point' : 'mixed'} />
        {gsFit.samples >= 3 && <Stat label="Speed/grade" value={`${gsFit.slopeMpsPerPct > 0 ? '+' : ''}${(gsFit.slopeMpsPerPct * 3.6).toFixed(1)}/%`} />}
        {food.bananas > 0 && <Stat label="≈ bananas" value={`${food.bananas} 🍌`} />}
        <Stat label="Accel smooth" value={`${accelSc}/100`} />
        <Stat label="Brake smooth" value={`${brakeSc}/100`} />
        <Stat label="Descent ctrl" value={`${descCtrl}/100`} />
        {movePace > 0 && <Stat label="Moving pace" value={`${Math.floor(movePace / 60)}:${(movePace % 60).toString().padStart(2, '0')}/km`} />}
        {trees > 0 && <Stat label="Offset" value={`${trees} tree-yr`} />}
        {range.usedPct > 0 && <Stat label="Range used" value={`${range.usedPct}%`} />}
        {range.remainingKm > 0 && <Stat label="Range left" value={`${metresToDisplay(range.remainingKm * 1000, units).value.toFixed(0)} ${metresToDisplay(0, units).unit}`} />}
      </View>

      <View style={styles.histCard}>
        <Text style={styles.cardTitle}>Time by gradient (seconds)</Text>
        <BarChart data={gradBands} accent="#7fd1ae" valueFmt={(v) => `${v}`} />
      </View>

      <View style={styles.histCard}>
        <Text style={styles.cardTitle}>Pacing by third ({units === 'kmh' ? 'km/h' : 'mph'}) · {thirds.shape}</Text>
        <BarChart data={thirdsBars} accent="#5db4ff" valueFmt={(v) => `${v}`} />
      </View>

      <View style={styles.histCard}>
        <Text style={styles.cardTitle}>Speed profile ({units === 'kmh' ? 'km/h' : 'mph'})</Text>
        <BarChart data={speedSpark} accent="#37e6a0" valueFmt={() => ''} />
      </View>

      <View style={styles.histCard}>
        <Text style={styles.cardTitle}>Speed deciles ({units === 'kmh' ? 'km/h' : 'mph'})</Text>
        <BarChart data={deciles} accent="#b48dff" valueFmt={(v) => `${v}`} />
      </View>

      {autoLaps.length > 0 && (
        <View style={styles.histCard}>
          <Text style={styles.cardTitle}>Auto laps (return to start)</Text>
          {autoLaps.map((l) => (
            <View key={l.lap} style={styles.lapRow}>
              <Text style={styles.lapLabel}>Lap {l.lap}</Text>
              <Text style={styles.lapVal}>{fmtSec(l.splitSec)} (at {fmtSec(l.elapsedSec)})</Text>
            </View>
          ))}
        </View>
      )}

      {legs.length > 1 && (
        <View style={styles.histCard}>
          <Text style={styles.cardTitle}>Journey legs (split by long stops)</Text>
          {legs.map((leg) => {
            const d = metresToDisplay(leg.distanceM, units);
            return (
              <View key={leg.index} style={styles.lapRow}>
                <Text style={styles.lapLabel}>Leg {leg.index}</Text>
                <Text style={styles.lapVal}>{d.value.toFixed(1)} {d.unit} · {fmtDuration(leg.movingSec * 1000)}{leg.stopAfterSec > 0 ? ` · stop ${fmtDuration(leg.stopAfterSec * 1000)}` : ''}</Text>
              </View>
            );
          })}
        </View>
      )}

      {splitMarks.length > 1 && (
        <View style={styles.histCard}>
          <Text style={styles.cardTitle}>Split times (per {units === 'kmh' ? 'km' : 'mi'})</Text>
          {splitMarks.map((s) => (
            <View key={s.markM} style={styles.lapRow}>
              <Text style={styles.lapLabel}>{Math.round(s.markM / unitM)} {units === 'kmh' ? 'km' : 'mi'}</Text>
              <Text style={styles.lapVal}>{fmtSec(s.elapsedSec)}</Text>
            </View>
          ))}
        </View>
      )}

      {evenPace.secPerKm > 0 && splitTargets.length > 1 && (
        <View style={styles.histCard}>
          <Text style={styles.cardTitle}>Even-split targets ({fmtSec(evenPace.secPerKm)}/{units === 'kmh' ? 'km' : 'mi'})</Text>
          {splitTargets.map((s) => (
            <View key={s.km} style={styles.lapRow}>
              <Text style={styles.lapLabel}>{s.km} {units === 'kmh' ? 'km' : 'mi'}</Text>
              <Text style={styles.lapVal}>{fmtSec(s.cumSec)}</Text>
            </View>
          ))}
          {neg.firstAvgMps > 0 && (() => {
            const need = secondHalfTargetMps(neg.firstAvgMps, trip.avgSpeedMps);
            const got = neg.secondAvgMps;
            return (
              <Text style={[styles.insight, { marginTop: 6 }]}>
                {neg.negative
                  ? `✓ Negative split — 2nd half ${mpsToDisplay(got, units).toFixed(0)} vs 1st ${mpsToDisplay(neg.firstAvgMps, units).toFixed(0)} ${units === 'kmh' ? 'km/h' : 'mph'}.`
                  : need > 0
                    ? `To negative-split you'd have needed ~${mpsToDisplay(need, units).toFixed(0)} ${units === 'kmh' ? 'km/h' : 'mph'} in the 2nd half (ran ${mpsToDisplay(got, units).toFixed(0)}).`
                    : 'First half was too fast to negative-split.'}
              </Text>
            );
          })()}
        </View>
      )}

      <View style={styles.histCard}>
        <Text style={styles.cardTitle}>Time by regime (seconds)</Text>
        <BarChart data={regimes} accent="#9b8cff" valueFmt={(v) => `${v}`} />
      </View>

      <View style={styles.histCard}>
        <Text style={styles.cardTitle}>Pacing by quarter ({units === 'kmh' ? 'km/h' : 'mph'})</Text>
        <BarChart data={quarters} accent="#5db4ff" valueFmt={(v) => `${v}`} />
      </View>

      <View style={styles.histCard}>
        <Text style={styles.cardTitle}>Intensity zones (seconds)</Text>
        <BarChart data={intZones} accent="#ff9f43" valueFmt={(v) => `${v}`} />
      </View>

      {powZones.length > 0 && (
        <View style={styles.histCard}>
          <Text style={styles.cardTitle}>Power zones @ {ftpW}W FTP (seconds)</Text>
          <BarChart data={powZones} accent="#ee5253" valueFmt={(v) => `${v}`} />
        </View>
      )}

      {pCurve.length > 0 && (
        <View style={styles.histCard}>
          <Text style={styles.cardTitle}>Power curve (best W by duration)</Text>
          <BarChart data={pCurve} accent="#ff6b6b" valueFmt={(v) => `${v}`} />
        </View>
      )}

      {(() => {
        const cp = cpFromTrip(trip, mass);
        if (!cp) return null;
        const wbal = wbalFromTrip(trip, mass);
        const spark = wbal ? wbalSparkline(wbal.series).map((v) => ({ label: '', value: Math.max(0, Math.round(v / 1000)) })) : [];
        return (
          <>
            <View style={styles.scoreCard}>
              <Stat label="Critical power" value={`${cp.cp} W`} />
              <Stat label="W′ (anaerobic)" value={`${(cp.wPrime / 1000).toFixed(1)} kJ`} />
              <Stat label="Est. FTP" value={`${ftpFromCp(cp.cp)} W`} />
              <Stat label="Pred 20-min" value={`${predictPower(cp.cp, cp.wPrime, 1200)} W`} />
              <Stat label="Pred 60-min" value={`${predictPower(cp.cp, cp.wPrime, 3600)} W`} />
              <Stat label="Fit" value={`${cpReliability(cp.r2)} (r²${cp.r2})`} />
              {wbal && <Stat label="W′ depletion" value={`${wbal.depletionPct}% ${wbalLabel(wbal.depletionPct)}`} />}
              {wbal && <Stat label="Min W′bal" value={`${(wbal.minWBal / 1000).toFixed(1)} kJ`} />}
              {wbal && wbal.secondsNearEmpty > 0 && <Stat label="Near-empty" value={`${wbal.secondsNearEmpty}s`} />}
            </View>
            {spark.length > 1 && (
              <View style={styles.histCard}>
                <Text style={styles.cardTitle}>W′ balance (kJ remaining)</Text>
                <BarChart data={spark} accent="#ff6b6b" valueFmt={() => ''} />
              </View>
            )}
          </>
        );
      })()}

      {bands && (
        <View style={styles.histCard}>
          <Text style={styles.cardTitle}>Speed-band time (s)</Text>
          <BarChart
            data={[
              { label: 'urban', value: Math.round(bands.urbanMs / 1000) },
              { label: 'rural', value: Math.round(bands.ruralMs / 1000) },
              { label: 'hwy', value: Math.round(bands.highwayMs / 1000) },
            ]}
            accent="#37e6a0"
            valueFmt={(v) => `${v}`}
          />
        </View>
      )}

      <View style={styles.histCard}>
        <Text style={styles.cardTitle}>Direction of travel (m)</Text>
        <BarChart data={bearings} accent="#5db4ff" valueFmt={(v) => (v > 0 ? `${v}` : '')} />
      </View>

      <View style={styles.histCard}>
        <Text style={styles.cardTitle}>Terrain time (s)</Text>
        <BarChart
          data={[
            { label: 'flat', value: Math.round(terr.flatMs / 1000) },
            { label: 'climb', value: Math.round(terr.climbMs / 1000) },
            { label: 'desc', value: Math.round(terr.descentMs / 1000) },
          ]}
          accent="#b48dff"
          valueFmt={(v) => `${v}`}
        />
      </View>

      {racePreds.length > 0 && (
        <View style={styles.histCard}>
          <Text style={styles.cardTitle}>Predicted race times (from fastest 5k)</Text>
          {racePreds.map((p) => (
            <View key={p.d} style={styles.lapRow}>
              <Text style={styles.lapLabel}>{p.d === 21097 ? 'Half' : `${p.d / 1000} km`}</Text>
              <Text style={styles.lapVal}>{fmtSec(p.sec)}</Text>
            </View>
          ))}
        </View>
      )}

      {zones.some((z) => z.value > 0) && (
        <View style={styles.histCard}>
          <Text style={styles.cardTitle}>Pace zones (seconds)</Text>
          <BarChart data={zones} accent="#37e6a0" valueFmt={(v) => `${v}`} />
        </View>
      )}

      {prs.length > 0 && (
        <View style={styles.histCard}>
          <Text style={styles.cardTitle}>Fastest distances</Text>
          {prs.map((p) => (
            <View key={p.d} style={styles.lapRow}>
              <Text style={styles.lapLabel}>{p.d / 1000} km</Text>
              <Text style={styles.lapVal}>{fmtSec(p.sec as number)}</Text>
            </View>
          ))}
        </View>
      )}

      <View style={styles.histCard}>
        <Text style={styles.cardTitle}>Acceleration distribution (m/s²)</Text>
        <BarChart data={accelBins} accent="#ffb84d" valueFmt={(v) => `${v}`} />
      </View>

      {climbCat !== 'none' && <Text style={styles.overspeed}>⛰️ {climbLabel(climbCat)} climb</Text>}

      {autoSplits.length > 0 && (
        <View style={styles.histCard}>
          <Text style={styles.cardTitle}>Auto splits (per {units === 'kmh' ? 'km' : 'mi'})</Text>
          {autoSplits.map((s) => (
            <View key={s.index} style={styles.lapRow}>
              <Text style={styles.lapLabel}>{s.index}</Text>
              <Text style={styles.lapVal}>{Math.floor(s.paceSecPerUnit / 60)}:{Math.round(s.paceSecPerUnit % 60).toString().padStart(2, '0')}</Text>
            </View>
          ))}
        </View>
      )}

      <View style={styles.histCard}>
        <Text style={styles.cardTitle}>Time in speed band ({units === 'kmh' ? 'km/h' : 'mph'}, seconds)</Text>
        <BarChart data={hist} accent={accent} valueFmt={(v) => `${v}`} />
      </View>

      {trip.splits && trip.splits.length > 0 && (() => {
        const laps = lapsFromSplits(trip);
        const ls = lapStats(laps);
        return (
          <View style={styles.histCard}>
            <Text style={styles.cardTitle}>Laps · consistency {lapConsistency(laps)}/100{negativeSplitLaps(laps) ? ' · negative split ✓' : ''}</Text>
            {laps.map((l) => {
              const d = metresToDisplay(l.distanceM, units);
              const fastest = l.index === ls.fastestIndex;
              const slowest = l.index === ls.slowestIndex && laps.length > 1;
              return (
                <View key={l.index} style={styles.lapRow}>
                  <Text style={[styles.lapLabel, fastest && { color: '#37e6a0', fontWeight: '700' }, slowest && { color: '#ff6b6b' }]}>
                    {fastest ? '⚡ ' : ''}Lap {l.index}
                  </Text>
                  <Text style={styles.lapVal}>{d.value.toFixed(2)} {d.unit} · {fmtDuration(l.durationMs)} · {mpsToDisplay(l.avgSpeedMps, units).toFixed(0)} {units === 'kmh' ? 'km/h' : 'mph'}</Text>
                </View>
              );
            })}
          </View>
        );
      })()}

      {trip.overspeedEvents && trip.overspeedEvents.length > 0 && (
        <Text style={styles.overspeed}>⚠️ {trip.overspeedEvents.length} over-limit episode(s) on this trip</Text>
      )}
    </>
  );
}

/** Side-by-side comparison of two trips (feature 7). */
function CompareBar({ a, b, units }: { a: TripSummary; b: TripSummary; units: 'kmh' | 'mph' }) {
  const col = (t: TripSummary) => {
    const d = metresToDisplay(t.distanceM, units);
    return (
      <View style={styles.compareCol}>
        <Text style={styles.compareTitle} numberOfLines={1}>{t.name || new Date(t.startedUtc).toLocaleDateString()}</Text>
        <Text style={styles.compareMetric}>{d.value.toFixed(1)} {d.unit}</Text>
        <Text style={styles.compareMetric}>{fmtDuration(t.durationMs)}</Text>
        <Text style={styles.compareMetric}>max {mpsToDisplay(t.maxSpeedMps, units).toFixed(0)}</Text>
        <Text style={styles.compareMetric}>avg {mpsToDisplay(t.avgSpeedMps, units).toFixed(0)}</Text>
        <Text style={styles.compareMetric}>smooth {t.smoothnessScore}</Text>
      </View>
    );
  };
  const rows = compareTrips(a, b);
  return (
    <View style={styles.compareBar}>
      <Text style={styles.cardTitle}>Comparison</Text>
      <View style={styles.compareCols}>
        {col(a)}
        {col(b)}
      </View>
      <View style={{ gap: 4, marginTop: 4 }}>
        {rows.map((r) => (
          <View key={r.label} style={styles.lapRow}>
            <Text style={styles.lapLabel}>{r.label}</Text>
            <Text style={[styles.lapVal, { color: r.winner === 'b' ? '#37e6a0' : r.winner === 'a' ? '#ff6b6b' : '#9aa5b8' }]}>
              {r.deltaPct > 0 ? '+' : ''}{r.deltaPct}% {r.winner === 'b' ? '▲' : r.winner === 'a' ? '▼' : '='}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function FilterChip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={() => { tap(); onPress(); }} accessibilityRole="button" accessibilityState={{ selected: active }} accessibilityLabel={label} style={[styles.fchip, active && styles.fchipOn]}>
      <Text style={[styles.fchipText, active && styles.fchipTextOn]}>{label}</Text>
    </Pressable>
  );
}

function ScoreBadge({ score, large }: { score: number; large?: boolean }) {
  const color = score >= 80 ? '#37e6a0' : score >= 55 ? '#ffb84d' : '#ff6b6b';
  return (
    <View style={[styles.score, { borderColor: color }, large && styles.scoreLarge]}>
      <Text style={[styles.scoreValue, { color }, large && { fontSize: 28 }]}>{score}</Text>
      <Text style={styles.scoreLabel}>smooth</Text>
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

function fmtDuration(ms: number): string {
  const s = Math.round(ms / 1000);
  const m = Math.floor(s / 60);
  const h = Math.floor(m / 60);
  if (h > 0) return `${h}h ${m % 60}m`;
  return `${m}m ${s % 60}s`;
}

const styles = StyleSheet.create({
  container: { padding: 20, gap: 14 },
  containerCompact: { padding: 12, gap: 8 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  h1: { color: '#fff', fontSize: 22, fontWeight: '800' },
  importBtn: { backgroundColor: '#0b0f1a', borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8, borderWidth: 1, borderColor: '#2a3346' },
  importText: { color: '#5db4ff', fontWeight: '700', fontSize: 13 },
  back: { color: '#5db4ff', fontSize: 16 },
  star: { color: '#5b6577', fontSize: 26 },
  odo: { alignItems: 'center', paddingVertical: 4 },
  odoValue: { color: '#fff', fontSize: 40, fontWeight: '800' },
  odoUnit: { color: '#9aa5b8', fontSize: 14 },
  search: { backgroundColor: '#0b0f1a', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10, color: '#fff', borderWidth: 1, borderColor: '#1b2233' },
  queryInfo: { color: '#7e8aa0', fontSize: 12, paddingHorizontal: 4 },
  queryWarn: { color: '#e2b341', fontSize: 12, paddingHorizontal: 4, marginTop: 2 },
  filterRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  fchip: { borderWidth: 1, borderColor: '#2a3346', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  fchipOn: { backgroundColor: '#5db4ff', borderColor: '#5db4ff' },
  fchipText: { color: '#9aa5b8', fontWeight: '600', fontSize: 12 },
  fchipTextOn: { color: '#06080f' },
  empty: { color: '#5b6577', textAlign: 'center', marginTop: 20 },
  monthHeader: { color: '#9aa5b8', fontSize: 13, fontWeight: '700', marginTop: 8, textTransform: 'uppercase', letterSpacing: 0.5 },
  card: { backgroundColor: '#0b0f1a', borderRadius: 14, padding: 14, gap: 10 },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardDate: { color: '#cfd6e4', fontSize: 14, fontWeight: '600' },
  cardAgo: { color: '#5b6577', fontSize: 11, marginTop: 2 },
  cardNote: { color: '#9aa3b2', fontSize: 12, fontStyle: 'italic', marginTop: 8, lineHeight: 16 },
  cardStats: { flexDirection: 'row', flexWrap: 'wrap', gap: 16 },
  nameInput: { color: '#fff', fontSize: 22, fontWeight: '800', borderBottomWidth: 1, borderBottomColor: '#1b2233', paddingVertical: 4 },
  date: { color: '#5b6577', fontSize: 13 },
  noteInput: { backgroundColor: '#0b0f1a', borderRadius: 12, padding: 12, color: '#cfd6e4', minHeight: 60, textAlignVertical: 'top', borderWidth: 1, borderColor: '#1b2233' },
  detailStats: { flexDirection: 'row', flexWrap: 'wrap', gap: 18, backgroundColor: '#0b0f1a', borderRadius: 14, padding: 16 },
  stat: { minWidth: 58 },
  statLabel: { color: '#5b6577', fontSize: 11, textTransform: 'uppercase' },
  statValue: { color: '#cfd6e4', fontSize: 16, fontWeight: '700', marginTop: 2 },
  score: { borderWidth: 2, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 4, alignItems: 'center' },
  scoreLarge: { paddingHorizontal: 18, paddingVertical: 10 },
  scoreValue: { fontSize: 16, fontWeight: '800' },
  scoreLabel: { color: '#5b6577', fontSize: 9, textTransform: 'uppercase' },
  scoreCard: { backgroundColor: '#0b0f1a', borderRadius: 14, padding: 16, flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 16 },
  scoreText: { color: '#9aa5b8', fontSize: 13, flex: 1 },
  histCard: { backgroundColor: '#0b0f1a', borderRadius: 14, padding: 14, gap: 8 },
  cardTitle: { color: '#9aa5b8', fontSize: 12, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5 },
  lapRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 },
  lapLabel: { color: '#cfd6e4', fontSize: 14 },
  lapVal: { color: '#9aa5b8', fontSize: 14 },
  overspeed: { color: '#ffb84d', fontSize: 13, textAlign: 'center' },
  badgeWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  recBadge: { backgroundColor: '#1a2740', borderColor: '#37e6a0', borderWidth: 1, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  recBadgeText: { color: '#37e6a0', fontWeight: '700', fontSize: 12 },
  insight: { color: '#cfd6e4', fontSize: 13, lineHeight: 19 },
  cardHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  headline: { color: '#cfd6e4', fontSize: 14, fontWeight: '600', marginTop: 2 },
  suggestTag: { backgroundColor: '#0b0f1a', borderColor: '#2a3346', borderWidth: 1, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  suggestTagText: { color: '#5db4ff', fontWeight: '600', fontSize: 12 },
  photo: { width: '100%', height: 200, borderRadius: 14 },
  starRow: { flexDirection: 'row', gap: 6 },
  starBig: { color: '#3f4858', fontSize: 28 },
  replayRow: { flexDirection: 'row', justifyContent: 'center', gap: 24 },
  replayBtn: { alignItems: 'center', paddingVertical: 8 },
  replayText: { color: '#5db4ff', fontWeight: '700' },
  compareBar: { backgroundColor: '#0b0f1a', borderRadius: 14, padding: 14, gap: 10 },
  compareCols: { flexDirection: 'row' },
  compareCol: { flex: 1, gap: 6 },
  compareMetric: { color: '#cfd6e4', fontSize: 14 },
  compareTitle: { color: '#fff', fontSize: 14, fontWeight: '700', marginBottom: 4 },
  selChip: { borderWidth: 2, borderColor: '#37e6a0' },
  note: { color: '#5b6577', fontSize: 12, textAlign: 'center' },
  exportRow: { flexDirection: 'row', gap: 12 },
  exportBtn: { flex: 1, padding: 14, alignItems: 'center', backgroundColor: '#0b0f1a', borderRadius: 12 },
  exportText: { color: '#5db4ff', fontWeight: '700' },
  deleteBtn: { padding: 14, alignItems: 'center' },
  deleteText: { color: '#ff6b6b', fontWeight: '700' },
});
