import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Guide, Step } from '@/core/guides/types';

vi.hoisted(() => {
  globalThis.BroadcastChannel = class {
    postMessage() {}
    addEventListener() {}
    removeEventListener() {}
    close() {}
  } as unknown as typeof BroadcastChannel;
});

import { db } from '../db';
import { emptyTrash, getGuides, getTrashedGuides, softDeleteGuide } from '../service';

const guide = (id: string, deletedAt: number | null = null): Guide => ({
  id,
  title: `Guide ${id}`,
  createdAt: 1,
  updatedAt: 2,
  stepIds: [`${id}-step`],
  starred: false,
  deletedAt,
});

const step = (id: string): Step => ({
  id,
  guideId: id.split('-')[0]!,
  index: 0,
  description: 'Click Save',
  action: 'click',
  url: 'https://app.test/',
  timestamp: 0,
});

describe('emptyTrash', () => {
  beforeEach(async () => {
    await db.guides.clear();
    await db.steps.clear();
    await db.screenshots.clear();
    await db.snapshots.clear();
    await db.transcripts.clear();
    await db.guides.bulkAdd([guide('keep'), guide('a'), guide('b')]);
    await db.steps.bulkAdd([step('keep-step'), step('a-step'), step('b-step')]);
    await softDeleteGuide('a');
    await softDeleteGuide('b');
  });

  it('removes only the guides already in the trash, with their steps', async () => {
    expect(await emptyTrash()).toBe(2);

    expect((await getTrashedGuides()).map((g) => g.id)).toEqual([]);
    expect((await getGuides()).map((g) => g.id)).toEqual(['keep']);
    expect(await db.steps.count()).toBe(1);
    expect((await db.steps.toArray())[0]?.guideId).toBe('keep');
  });

  it('is a no-op when the trash is already empty', async () => {
    await emptyTrash();

    expect(await emptyTrash()).toBe(0);
    expect((await getGuides()).map((g) => g.id)).toEqual(['keep']);
  });
});
