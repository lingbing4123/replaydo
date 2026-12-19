import { localStorage } from '@/core/env';
import type { ReplayPreset } from '@/core/guideme/replay-preset';

export async function loadReplayPresets(guideId: string): Promise<ReplayPreset[]> {
  const stored = await localStorage.get(['replayPresets']);
  const all = stored.replayPresets;
  if (!all || typeof all !== 'object') return [];
  const list = all[guideId];
  if (!Array.isArray(list)) return [];
  return list.filter(
    (preset): preset is ReplayPreset =>
      !!preset &&
      typeof preset === 'object' &&
      typeof preset.id === 'string' &&
      typeof preset.name === 'string' &&
      !!preset.values &&
      typeof preset.values === 'object',
  );
}
