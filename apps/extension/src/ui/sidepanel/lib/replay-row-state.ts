import type { ReplayInputRow } from './replay-input-rows';

export type ReplayRowState = 'unchanged' | 'changed' | 'missing';

export function replayRowState(row: ReplayInputRow, value: string): ReplayRowState {
  if (value === (row.recorded ?? '')) return row.recorded === null ? 'missing' : 'unchanged';
  return value === '' ? 'missing' : 'changed';
}
