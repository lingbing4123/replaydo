import type { ReplayInputRow } from './replay-input-rows';

export function replayOverrides(
  rows: readonly ReplayInputRow[],
  values: Readonly<Record<string, string>>,
): Record<string, string> | undefined {
  const overrides: Record<string, string> = {};
  for (const row of rows) {
    const value = values[row.step.id];
    if (value !== undefined && value !== (row.recorded ?? '')) overrides[row.step.id] = value;
  }
  return Object.keys(overrides).length > 0 ? overrides : undefined;
}
