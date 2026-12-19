import { beforeEach, describe, expect, it } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import type { ReplayPreset } from '@/core/guideme/replay-preset';
import type { ElementMeta, Step } from '@/core/guides/types';
import { replayInputRows } from '../lib/replay-input-rows';
import { replayPresetValues } from '../lib/replay-preset-values';
import { loadReplayPresets } from '../lib/replay-presets';
import { saveReplayPresets } from '../lib/save-replay-presets';

function meta(): ElementMeta {
  return {
    tag: 'input',
    cssSelector: 'input',
    textContent: null,
    ariaLabel: null,
    placeholder: null,
    altText: null,
    name: null,
    role: 'input',
    inputType: 'text',
    rect: { x: 0, y: 0, width: 100, height: 20 },
    devicePixelRatio: 1,
  };
}

function step(id: string, index: number, inputValue?: string): Step {
  return {
    id,
    guideId: 'g1',
    index,
    description: `Type ${id}`,
    action: 'input',
    url: 'https://app.test/',
    timestamp: index,
    elementMeta: meta(),
    inputValue,
  };
}

beforeEach(async () => {
  await fakeBrowser.storage.local.clear();
});

describe('replay presets', () => {
  it('saves and loads presets per guide', async () => {
    const presets: ReplayPreset[] = [{ id: 'p1', name: 'Staging', values: { a: 'staging-a' } }];
    await saveReplayPresets('g1', presets);
    await saveReplayPresets('g2', [{ id: 'p2', name: 'Prod', values: { a: 'prod-a' } }]);

    expect(await loadReplayPresets('g1')).toEqual(presets);
    expect(await loadReplayPresets('g2')).toEqual([{ id: 'p2', name: 'Prod', values: { a: 'prod-a' } }]);
    expect(await loadReplayPresets('missing')).toEqual([]);
  });

  it('ignores corrupted stored presets', async () => {
    await fakeBrowser.storage.local.set({ replayPresets: 'nope' });
    expect(await loadReplayPresets('g1')).toEqual([]);

    await fakeBrowser.storage.local.set({ replayPresets: { g1: [{ id: 1 }, null] } });
    expect(await loadReplayPresets('g1')).toEqual([]);
  });

  it('applies a preset to the rows and falls back to recorded values', () => {
    const rows = replayInputRows([step('a', 0, 'old-a'), step('b', 1, 'old-b')]);
    const values = replayPresetValues(rows, { id: 'p1', name: 'Staging', values: { a: 'new-a' } });

    expect(values).toEqual({ a: 'new-a', b: 'old-b' });
  });
});
