/**
 * Perception orchestrator (round 87). Ties the registry + scheduler + benchmark into one per-frame
 * decision: which models to run within the budget (adapting to measured latency), then records
 * their run-times and last-run timestamps. Decoupled from the actual model calls (the hook invokes
 * them) so it stays pure + testable.
 */
import { ModelRegistry, FRAME_BUDGET_MS } from './registry';
import { LatencyTracker } from './benchmark';
import { planFrame, ScheduleDecision } from './scheduler';

export class PerceptionOrchestrator {
  readonly registry: ModelRegistry;
  readonly latency = new LatencyTracker();
  private lastRun = new Map<string, number>();

  constructor(registry = new ModelRegistry(), private readonly budgetMs = FRAME_BUDGET_MS) {
    this.registry = registry;
  }

  /** Decide which models to run this frame (adaptive cost from the benchmark). */
  plan(now: number): ScheduleDecision {
    return planFrame(now, this.registry.specs(), this.lastRun, this.budgetMs, this.latency.costMap());
  }

  /** Report a model ran in `ms` at time `now` — updates benchmark + scheduling clocks. */
  report(model: string, ms: number, now: number): void {
    this.latency.record(model, ms);
    this.lastRun.set(model, now);
    this.registry.markRun(model, now);
  }

  /** Achievable FPS if the planned set ran back-to-back. */
  fps(decision: ScheduleDecision): number {
    return this.latency.estimatedFps(decision.run);
  }

  reset(): void {
    this.latency.reset();
    this.lastRun.clear();
  }
}
