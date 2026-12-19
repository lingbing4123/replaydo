import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  globalThis.BroadcastChannel = class {
    postMessage() {}
    addEventListener() {}
    removeEventListener() {}
    close() {}
  } as unknown as typeof BroadcastChannel;
});

import { db } from '../db';
import { getGuide, mergeSteps, splitStep } from '../service';
import type { Guide, Step } from '../types';

const guide: Guide = {
  id: 'g1',
  title: 'Guide',
  createdAt: 1,
  updatedAt: 1,
  stepIds: ['s1', 's2'],
  starred: false,
  deletedAt: null,
};

function step(id: string, index: number, overrides: Partial<Step> = {}): Step {
  return {
    id,
    guideId: 'g1',
    index,
    description: `Step ${id}`,
    action: 'click',
    url: 'https://app.test/',
    timestamp: index,
    ...overrides,
  };
}

beforeEach(async () => {
  await db.delete();
  await db.open();
  await db.guides.add(guide);
  await db.steps.bulkAdd([step('s1', 0), step('s2', 1)]);
});

describe('mergeSteps', () => {
  it('joins the next step description into the first and removes the next step', async () => {
    await mergeSteps('g1', 's1');

    const result = await getGuide('g1');
    expect(result?.steps.map((item) => [item.id, item.description, item.index])).toEqual([
      ['s1', 'Step s1\nStep s2', 0],
    ]);
    expect(result?.guide.stepIds).toEqual(['s1']);
  });

  it('does nothing for the last step', async () => {
    await mergeSteps('g1', 's2');

    expect((await getGuide('g1'))?.steps).toHaveLength(2);
  });
});

describe('splitStep', () => {
  it('splits the description and inserts a copy right after the original', async () => {
    await db.steps.update('s1', { description: 'Click Save. Type the name' });

    const copy = await splitStep('g1', 's1');

    expect(copy?.description).toBe('Type the name');
    const result = await getGuide('g1');
    expect(result?.steps.map((item) => [item.id, item.description, item.index])).toEqual([
      ['s1', 'Click Save.', 0],
      [copy!.id, 'Type the name', 1],
      ['s2', 'Step s2', 2],
    ]);
    expect(result?.guide.stepIds).toEqual(['s1', copy!.id, 's2']);
  });

  it('duplicates the screenshot for the new step', async () => {
    await db.screenshots.add({
      id: 'shot1',
      stepId: 's1',
      blob: new Blob(['img'], { type: 'image/png' }),
      mimeType: 'image/png',
      width: 10,
      height: 10,
    });
    await db.steps.update('s1', { screenshotId: 'shot1' });

    const copy = await splitStep('g1', 's1');

    expect(copy?.screenshotId).toBeTruthy();
    expect(copy?.screenshotId).not.toBe('shot1');
    expect(await db.screenshots.get(copy!.screenshotId!)).toBeTruthy();
  });
});
