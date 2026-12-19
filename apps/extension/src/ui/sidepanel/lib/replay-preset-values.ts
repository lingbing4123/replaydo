import type { ReplayPreset } from '@/core/guideme/replay-preset';
import type { ReplayInputRow } from './replay-input-rows';

export function replayPresetValues(rows: readonly ReplayInputRow[], preset: ReplayPreset): Record<string, string> {
  return Object.fromEntries(rows.map((row) => [row.step.id, preset.values[row.step.id] ?? row.recorded ?? '']));
}
