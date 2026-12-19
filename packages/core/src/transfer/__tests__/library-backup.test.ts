import 'fake-indexeddb/auto';
import { strFromU8, unzipSync } from 'fflate';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  globalThis.BroadcastChannel = class {
    postMessage() {}
    addEventListener() {}
    removeEventListener() {}
    close() {}
  } as unknown as typeof BroadcastChannel;
});

vi.mock('../flatten', () => ({
  flattenScreenshot: async (screenshot: { id: string; stepId: string; blob: Blob; width: number; height: number }) => ({
    meta: {
      id: screenshot.id,
      stepId: screenshot.stepId,
      mimeType: 'image/webp',
      width: screenshot.width,
      height: screenshot.height,
    },
    blob: screenshot.blob,
    redacted: false,
  }),
}));

import { db } from '@/core/guides/db';
import { exportLibraryBackup } from '../library-backup';
import { restoreLibraryBackup } from '../restore-library';

beforeEach(async () => {
  await db.delete();
  await db.open();
});

describe('library backup', () => {
  it('exports a compressed archive without narration transcripts and restores it', async () => {
    await db.guides.add({
      id: 'g1',
      title: 'Weekly report',
      tags: ['Weekly', 'report'],
      caseMeta: { caseId: 'TC-1' },
      createdAt: 1,
      updatedAt: 1,
      stepIds: ['s1'],
      starred: true,
      deletedAt: null,
    });
    await db.steps.add({
      id: 's1',
      guideId: 'g1',
      index: 0,
      description: 'Click Save',
      action: 'click',
      url: 'https://app.test/',
      timestamp: 1,
      screenshotId: 'shot1',
      narratedDescription: 'spoken words',
    });
    await db.screenshots.add({
      id: 'shot1',
      stepId: 's1',
      blob: new Blob([new Uint8Array([1, 2, 3])], { type: 'image/webp' }),
      mimeType: 'image/webp',
      width: 10,
      height: 10,
    });
    await db.snapshots.add({
      id: 'snap1',
      guideId: 'g1',
      createdAt: 1,
      contentHash: 'hash',
      title: 'Weekly report',
      stepIds: ['s1'],
      steps: [
        {
          id: 's1',
          guideId: 'g1',
          index: 0,
          description: 'Click Save',
          action: 'click',
          url: 'https://app.test/',
          timestamp: 1,
          screenshotId: 'shot1',
        },
      ],
      screenshots: [{ id: 'shot1', stepId: 's1', mimeType: 'image/webp', width: 10, height: 10 }],
    });
    await db.transcripts.add({ id: 't1', guideId: 'g1', epochMs: 1, createdAt: 1, lines: [] });

    const blob = await exportLibraryBackup();
    const entries = unzipSync(new Uint8Array(await blob.arrayBuffer()));
    const manifest = JSON.parse(strFromU8(entries['manifest.json']!));
    expect(manifest.guides).toHaveLength(1);
    expect(manifest.steps[0].narratedDescription).toBeUndefined();
    expect(manifest.transcripts).toBeUndefined();
    expect(Object.keys(entries).sort()).toEqual(['manifest.json', 'screenshots/shot1.webp']);

    await db.delete();
    await db.open();

    const result = await restoreLibraryBackup(blob);

    expect(result.guides).toBe(1);
    const guides = await db.guides.toArray();
    expect(guides).toHaveLength(1);
    expect(guides[0]!.title).toBe('Weekly report');
    expect(guides[0]!.starred).toBe(true);
    expect(guides[0]!.caseMeta).toEqual({ caseId: 'TC-1' });
    const steps = await db.steps.toArray();
    expect(steps).toHaveLength(1);
    expect(steps[0]!.guideId).toBe(guides[0]!.id);
    expect(steps[0]!.screenshotId).toBeTruthy();
    const screenshots = await db.screenshots.toArray();
    expect(screenshots).toHaveLength(1);
    expect(screenshots[0]!.stepId).toBe(steps[0]!.id);
    expect(await screenshots[0]!.blob!.arrayBuffer()).toEqual(new Uint8Array([1, 2, 3]).buffer);
    const snapshots = await db.snapshots.toArray();
    expect(snapshots).toHaveLength(1);
    expect(snapshots[0]!.guideId).toBe(guides[0]!.id);
    expect(snapshots[0]!.stepIds).toEqual([steps[0]!.id]);
  });

  it('rejects a file that is not a backup', async () => {
    await expect(restoreLibraryBackup(new Blob(['not a zip']))).rejects.toThrow();
  });
});
