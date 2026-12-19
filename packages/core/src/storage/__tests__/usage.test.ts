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

import { db } from '@/core/guides/db';
import { clearSnapshots, clearTranscripts, clearVoiceClips } from '@/core/guides/service';
import { storageUsage } from '../usage';

beforeEach(async () => {
  await db.delete();
  await db.open();
});

describe('storageUsage', () => {
  it('counts rows and bytes across the library tables', async () => {
    await db.guides.bulkAdd([
      {
        id: 'g1',
        title: 'One',
        createdAt: 1,
        updatedAt: 1,
        stepIds: [],
        starred: false,
        deletedAt: null,
      },
      {
        id: 'g2',
        title: 'Trashed',
        createdAt: 1,
        updatedAt: 1,
        stepIds: [],
        starred: false,
        deletedAt: 2,
      },
    ]);
    await db.screenshots.add({
      id: 'shot',
      stepId: 's1',
      blob: new Blob([new Uint8Array(100)], { type: 'image/png' }),
      mimeType: 'image/png',
      width: 10,
      height: 10,
    });
    await db.voiceClips.add({ id: 'clip', bytes: new ArrayBuffer(50), createdAt: 1 });

    const usage = await storageUsage();

    expect(usage.guides).toBe(2);
    expect(usage.trashedGuides).toBe(1);
    expect(usage.screenshots).toBe(1);
    expect(usage.screenshotBytes).toBe(100);
    expect(usage.voiceClips).toBe(1);
    expect(usage.voiceClipBytes).toBe(50);
    expect(usage.totalBytes).toBeGreaterThanOrEqual(150);
  });

  it('clears snapshots, transcripts and voice clips', async () => {
    await db.snapshots.add({
      id: 'snap',
      guideId: 'g1',
      createdAt: 1,
      contentHash: 'h',
      title: 'One',
      stepIds: [],
      steps: [],
      screenshots: [],
    });
    await db.transcripts.add({ id: 't1', guideId: 'g1', epochMs: 1, createdAt: 1, lines: [] });
    await db.voiceClips.add({ id: 'clip', bytes: new ArrayBuffer(10), createdAt: 1 });

    expect(await clearSnapshots()).toBe(1);
    expect(await clearTranscripts()).toBe(1);
    expect(await clearVoiceClips()).toBe(1);

    const usage = await storageUsage();
    expect(usage.snapshots).toBe(0);
    expect(usage.transcripts).toBe(0);
    expect(usage.voiceClips).toBe(0);
  });
});
