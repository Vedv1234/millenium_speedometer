/**
 * Per-frame vision runtime (integration round). Given the round-87 orchestrator's plan for this
 * frame, run only the scheduled models, time each one, and report the latency back so the
 * scheduler adapts. Decoupled from React and from the actual model calls (passed in as runners) so
 * the scheduling/measurement glue is pure + testable.
 */
import { RgbFrame } from './frameSource';
import { PerceptionOrchestrator } from '../perception/orchestrator';
import { ScheduleDecision } from '../perception/scheduler';

/** A runner executes one model's inference on the frame (and ingests its output downstream). */
export type ModelRunner = (frame: RgbFrame) => void;

export interface FrameRunResult {
  decision: ScheduleDecision;
  ran: string[];
}

/**
 * Execute the scheduled-and-available runners for one frame.
 * @param clock high-resolution time source (ms), injectable for tests
 */
export function runFrame(
  orchestrator: PerceptionOrchestrator,
  frame: RgbFrame,
  runners: Map<string, ModelRunner>,
  now: number,
  clock: () => number = () => Date.now(),
): FrameRunResult {
  const decision = orchestrator.plan(now);
  const ran: string[] = [];
  for (const name of decision.run) {
    const runner = runners.get(name);
    if (!runner) continue; // model in the plan but no runner attached (e.g. heuristic-only) → skip timing
    const t0 = clock();
    runner(frame);
    orchestrator.report(name, Math.max(0, clock() - t0), now);
    ran.push(name);
  }
  return { decision, ran };
}
