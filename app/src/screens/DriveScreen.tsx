import React, { useEffect, useRef, useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable } from 'react-native';
import { useSettings } from '../state/settings';
import { usePalette } from '../state/theme';
import { tap } from '../utils/haptics';
import { sharedFrameSource, RgbFrame } from '../vision/frameSource';
import { useDemoFrameFeed } from '../vision/useDemoFrameFeed';
import { DEMO_SCENARIOS, DemoScenario } from '../vision/demoFrames';
import { CameraPreview } from '../components/CameraPreview';
import { DrivingRiskHud } from '../components/DrivingRiskHud';
import { LaneOverlay } from '../components/LaneOverlay';
import { DetectionOverlay } from '../components/DetectionOverlay';
import { CollisionWarning } from '../components/CollisionWarning';
import { SpeedLimitBanner } from '../components/SpeedLimitBanner';
import { SceneBadge } from '../components/SceneBadge';
import { DriverAlert } from '../components/DriverAlert';
import { VisualOdometryBadge } from '../components/VisualOdometryBadge';
import { TrafficLightBadge } from '../components/TrafficLightBadge';
import { AdasStatusPanel } from '../components/AdasStatusPanel';
import { useLaneAssist } from '../vision/seg/useLaneAssist';
import { useSceneUnderstanding } from '../vision/scene/useSceneUnderstanding';
import { useDriverMonitor } from '../vision/dms/useDriverMonitor';
import { useVisualOdometry } from '../vision/flow/useVisualOdometry';
import { useTrafficLight } from '../vision/trafficlight/useTrafficLight';
import { useRoadSignDetection } from '../vision/useRoadSignDetection';
import { useForwardCollision } from '../vision/depth/useForwardCollision';
import { useDrivingIntelligence } from '../perception/useDrivingIntelligence';
import { hazardsFromWorld } from '../perception/hazardInputs';
import { summarizeHealth } from '../perception/health';

/**
 * Drive / ADAS screen (integration round). The single place the round 79–87 vision stack runs as
 * part of the app: it subscribes to the shared camera frame source, fans each frame out to the
 * enabled vision hooks, funnels their outputs into the shared WorldState, and renders the overlays
 * plus the unified driving-risk HUD and an observability panel. A built-in **demo feed** pushes
 * synthetic frames so the pipeline is visible with no hardware camera; a real camera uses the same
 * `sharedFrameSource.push` seam.
 */
export function DriveScreen() {
  const { settings } = useSettings();
  const palette = usePalette();
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [demoOn, setDemoOn] = useState(false);
  const [scenario, setScenario] = useState<DemoScenario>('fog');

  const lane = useLaneAssist(settings.laneAssistEnabled);
  const scene = useSceneUnderstanding(settings.sceneUnderstandingEnabled);
  const driver = useDriverMonitor(settings.driverMonitorEnabled);
  const vo = useVisualOdometry(settings.visualOdometryEnabled);
  const tl = useTrafficLight(settings.trafficLightEnabled);
  const detection = useRoadSignDetection(settings.showDetectionBoxes);
  const collision = useForwardCollision(settings.forwardCollisionEnabled);
  const intel = useDrivingIntelligence(settings.unifiedRiskHudEnabled);

  useDemoFrameFeed(demoOn, scenario);

  const refs = useRef({ lane, scene, driver, vo, tl, detection, collision, intel });
  refs.current = { lane, scene, driver, vo, tl, detection, collision, intel };

  const onFrame = useCallback((frame: RgbFrame) => {
    const { lane: l, scene: s, driver: d, vo: v, tl: t, detection: det, collision: col, intel: it } = refs.current;
    const now = frame.t || Date.now();
    if (settings.laneAssistEnabled) l.processFrame(frame.data, frame.width, frame.height);
    if (settings.sceneUnderstandingEnabled) s.processFrame(frame.data, frame.width, frame.height);
    if (settings.driverMonitorEnabled) d.processFrame(frame.data, frame.width, frame.height);
    if (settings.visualOdometryEnabled) v.processFrame(frame.data, frame.width, frame.height);
    if (settings.showDetectionBoxes) det.processFrame(frame.data, frame.width, frame.height);
    if (settings.forwardCollisionEnabled) col.processFrame(frame.data, frame.width, frame.height, null, 0);
    if (settings.trafficLightEnabled) {
      t.processFrame(frame.data, frame.width, frame.height, { speedMps: 0, distanceToStopLineM: 40, friction: s.friction });
    }

    if (settings.unifiedRiskHudEnabled) {
      if (settings.laneAssistEnabled && l.lanes) it.ingest('lane', { departure: l.lanes.departure }, 0.8, now);
      if (settings.sceneUnderstandingEnabled) it.ingest('scene_condition', { friction: s.friction, visibility: s.visibility }, s.confidence || 0.5, now);
      if (settings.driverMonitorEnabled) it.ingest('driver_attention', { drowsiness: d.drowsiness, distracted: d.distracted }, d.faceQuality || 0.5, now);
      if (settings.forwardCollisionEnabled && col.ttcSec != null) it.ingest('depth_collision', { ttcSec: col.ttcSec }, 0.7, now);
      if (settings.trafficLightEnabled && t.risk) it.ingest('traffic_light', { redOvershootM: t.risk.overshootM }, 0.7, now);
      it.evaluate(hazardsFromWorld(it.world, now), now);
    }
  }, [settings.laneAssistEnabled, settings.sceneUnderstandingEnabled, settings.driverMonitorEnabled, settings.visualOdometryEnabled, settings.showDetectionBoxes, settings.forwardCollisionEnabled, settings.trafficLightEnabled, settings.unifiedRiskHudEnabled]);

  useEffect(() => sharedFrameSource.subscribe(onFrame), [onFrame]);

  const enabledFlags = [
    settings.laneAssistEnabled, settings.sceneUnderstandingEnabled, settings.driverMonitorEnabled,
    settings.visualOdometryEnabled, settings.trafficLightEnabled, settings.showDetectionBoxes,
    settings.forwardCollisionEnabled,
  ];
  const enabledCount = enabledFlags.filter(Boolean).length;
  const loadedCount = [lane.ready, scene.usingModel, driver.ready, settings.visualOdometryEnabled, tl.usingModel, detection.ready, collision.ready].filter(Boolean).length;
  const health = summarizeHealth(
    { total: enabledFlags.length, enabled: enabledCount, loaded: loadedCount },
    sharedFrameSource.hasProducer,
    demoOn ? 4 : 0,
    intel.risk.tier,
  );

  return (
    <ScrollView style={[styles.root, { backgroundColor: palette.bg }]} contentContainerStyle={styles.content}>
      <Text style={[styles.heading, { color: palette.text }]}>Drive assist</Text>
      <AdasStatusPanel health={health} />

      <View style={styles.previewWrap} onLayout={(e) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
        <CameraPreview frameSource={sharedFrameSource}>
          {settings.laneAssistEnabled && size.w > 0 && (
            <LaneOverlay lanes={lane.lanes} width={size.w} height={size.h} departing={lane.departing} />
          )}
          {settings.showDetectionBoxes && size.w > 0 && (
            <DetectionOverlay tracks={detection.tracks} width={size.w} height={size.h} />
          )}
          {settings.showDetectionBoxes && detection.limit != null && (
            <SpeedLimitBanner limit={detection.limit} speedMps={0} units={settings.units} tolerancePct={settings.overspeedTolerancePct} />
          )}
          {settings.forwardCollisionEnabled && (
            <CollisionWarning distanceM={collision.distanceM} ttcSec={collision.ttcSec} following={collision.following} />
          )}
          {settings.unifiedRiskHudEnabled && <DrivingRiskHud risk={intel.risk} alert={intel.alert} />}
          {settings.driverMonitorEnabled && (
            <DriverAlert attention={driver.attention} drowsiness={driver.drowsiness} drowsinessLevel={driver.drowsinessLevel} perclos={driver.perclos} />
          )}
        </CameraPreview>
      </View>

      <View style={styles.badges}>
        {settings.sceneUnderstandingEnabled && <SceneBadge scene={scene} units={settings.units} />}
        {settings.trafficLightEnabled && <TrafficLightBadge state={tl.state} dilemma={tl.dilemma} risk={tl.risk} />}
        {settings.visualOdometryEnabled && (
          <VisualOdometryBadge voSpeedMps={vo.voSpeedMps} confidence={vo.confidence} features={vo.features} calibrated={vo.calibrated} units={settings.units} />
        )}
      </View>

      <View style={styles.demoBox}>
        <View style={styles.demoHead}>
          <Text style={styles.demoTitle}>Demo feed (no camera)</Text>
          <Pressable onPress={() => { tap(); setDemoOn((v) => !v); }} style={[styles.demoBtn, { backgroundColor: demoOn ? '#37e6a0' : '#2a3344' }]}>
            <Text style={[styles.demoBtnText, { color: demoOn ? '#06281c' : '#cdd6e4' }]}>{demoOn ? 'Stop' : 'Start'}</Text>
          </Pressable>
        </View>
        <View style={styles.scenarioRow}>
          {DEMO_SCENARIOS.map((sc) => (
            <Pressable key={sc} onPress={() => { tap(); setScenario(sc); }} style={[styles.chip, scenario === sc && { borderColor: settings.accent }]}>
              <Text style={[styles.chipText, scenario === sc && { color: '#fff' }]}>{sc.replace('_', ' ')}</Text>
            </Pressable>
          ))}
        </View>
        <Text style={styles.note}>Feeds synthetic frames so the overlays + risk meter react without a camera. A real camera uses the same frame-source seam (see README).</Text>
      </View>

      {enabledCount === 0 && (
        <Text style={styles.hint}>Enable lane assist, road-condition, driver monitoring, visual odometry or traffic-light features in Settings to use the Drive screen.</Text>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: 14, gap: 12 },
  heading: { fontSize: 22, fontWeight: '800' },
  previewWrap: { height: 300 },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  demoBox: { backgroundColor: 'rgba(10,16,26,0.6)', borderRadius: 12, padding: 12, gap: 8 },
  demoHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  demoTitle: { color: '#e7eef7', fontSize: 14, fontWeight: '800' },
  demoBtn: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 8 },
  demoBtnText: { fontWeight: '800', fontSize: 13 },
  scenarioRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { borderWidth: 1, borderColor: '#2a3344', borderRadius: 14, paddingHorizontal: 10, paddingVertical: 4 },
  chipText: { color: '#9fb0c4', fontSize: 12 },
  note: { color: '#5b6577', fontSize: 11, lineHeight: 16 },
  hint: { color: '#5b6577', fontSize: 13, lineHeight: 19, marginTop: 4 },
});
