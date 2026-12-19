import { unzipSync } from 'fflate';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../bundle', () => ({
  exportGuideAsBundle: async (guide: { title: string }) => new Blob([guide.title], { type: 'application/zip' }),
}));

import type { Guide } from '@/core/guides/types';
import { exportGuidesAsZip } from '../guides-zip';

const guide = (id: string, title: string): Guide => ({
  id,
  title,
  createdAt: 1,
  updatedAt: 1,
  stepIds: [],
  starred: false,
  deletedAt: null,
});

const input = (id: string, title: string) => ({ guide: guide(id, title), steps: [], screenshots: new Map() });

beforeEach(() => {
  vi.clearAllMocks();
});

describe('exporting several guides at once', () => {
  it('wraps each guide as its own bundle', async () => {
    const blob = await exportGuidesAsZip([input('one', 'Weekly report'), input('two', 'Daily report')]);

    const entries = unzipSync(new Uint8Array(await blob.arrayBuffer()));
    expect(Object.keys(entries).sort()).toEqual(['Daily report.replaydo', 'Weekly report.replaydo']);
    expect(new TextDecoder().decode(entries['Weekly report.replaydo'] as Uint8Array)).toBe('Weekly report');
  });

  it('keeps duplicate titles apart', async () => {
    const blob = await exportGuidesAsZip([input('one', 'Report'), input('two', 'Report'), input('three', 'Report')]);

    const entries = unzipSync(new Uint8Array(await blob.arrayBuffer()));
    expect(Object.keys(entries).sort()).toEqual(['Report (2).replaydo', 'Report (3).replaydo', 'Report.replaydo']);
  });

  it('produces an empty archive when nothing was selected', async () => {
    const blob = await exportGuidesAsZip([]);

    const entries = unzipSync(new Uint8Array(await blob.arrayBuffer()));
    expect(Object.keys(entries)).toEqual([]);
  });
});
