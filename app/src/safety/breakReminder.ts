/**
 * Long-drive fatigue break reminder (feature 3). Pure + testable.
 */
export interface BreakStatus {
  due: boolean;
  drivenMin: number;
  message: string;
}

/** Suggest a rest break once continuous driving exceeds the threshold. */
export function drivingBreakDue(continuousDriveMs: number, thresholdMin = 120): BreakStatus {
  const drivenMin = Math.floor(continuousDriveMs / 60000);
  if (thresholdMin > 0 && drivenMin >= thresholdMin) {
    return { due: true, drivenMin, message: `You've been driving ${Math.floor(drivenMin / 60)}h ${drivenMin % 60}m — take a break.` };
  }
  return { due: false, drivenMin, message: '' };
}
