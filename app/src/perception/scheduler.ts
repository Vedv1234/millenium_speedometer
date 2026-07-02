/**
 * Frame-budget model scheduler (round 87). Running every vision model on every frame blows the
 * ~33 ms budget, so the scheduler picks which models to run this frame: those whose interval has
 * elapsed, greedily by priority until the time budget (using measured/typical costs) is spent.
 * Speed (interval 0) always runs. Pure + testable — the heart of real-time on-device perception.
 */
import { ModelSpec } from './types';

export interface ScheduleDecision {
  run: string[]; // model names to execute this frame
  skipped: string[];
  plannedCostMs: number;
}

/**
 * @param now epoch ms
 * @param specs model specs (priority/cost/interval)
 * @param lastRun map model→last-run epoch ms
 * @param budgetMs frame time budget
 * @param costOverride optional measured cost per model (from the benchmark)
 */
export function planFrame(
  now: number,
  specs: ModelSpec[],
  lastRun: Map<string, number>,
  budgetMs: number,
  costOverride?: Map<string, number>,
): ScheduleDecision {
  const cost = (m: ModelSpec) => costOverride?.get(m.name) ?? m.typicalCostMs;
  // Due = interval elapsed (intervalMs 0 ⇒ always due).
  const due = specs.filter((m) => {
    const last = lastRun.get(m.name);
    return m.intervalMs <= 0 || last == null || now - last >= m.intervalMs;
  });
  due.sort((a, b) => b.priority - a.priority);

  const run: string[] = [];
  const skipped: string[] = [];
  let spent = 0;
  for (const m of due) {
    const c = cost(m);
    if (m.intervalMs <= 0 || spent + c <= budgetMs) {
      run.push(m.name);
      spent += c;
    } else {
      skipped.push(m.name);
    }
  }
  // Models not due this frame are implicitly skipped too.
  for (const m of specs) if (!run.includes(m.name) && !skipped.includes(m.name)) skipped.push(m.name);
  return { run, skipped, plannedCostMs: spent };
}
