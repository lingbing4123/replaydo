import { localStorage } from '@/core/env';
import type { ReplayPreset } from '@/core/guideme/replay-preset';

export async function saveReplayPresets(guideId: string, presets: ReplayPreset[]): Promise<void> {
  const stored = await localStorage.get(['replayPresets']);
  const all = stored.replayPresets && typeof stored.replayPresets === 'object' ? stored.replayPresets : {};
  await localStorage.set({ replayPresets: { ...all, [guideId]: presets } });
}
