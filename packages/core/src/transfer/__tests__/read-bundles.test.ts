import { strToU8, zipSync } from 'fflate';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { readBundle } = vi.hoisted(() => ({ readBundle: vi.fn() }));

vi.mock('../parse', () => ({ readBundle: (...args: unknown[]) => readBundle(...args) }));

import { readBundles } from '../read-bundles';

const archive = (entries: Record<string, string>, name = 'batch.zip') =>
  new File([zipSync(Object.fromEntries(Object.entries(entries).map(([path, text]) => [path, strToU8(text)])))], name);

beforeEach(() => {
  vi.clearAllMocks();
  readBundle.mockImplementation(async (blob: Blob) => ({ manifest: { name: await blob.text() }, images: new Map() }));
});

describe('reading one picked batch', () => {
  it('reads a lone bundle', async () => {
    const file = new File(['single'], 'report.mimik');

    const result = await readBundles([file]);

    expect(result.rejected).toBe(0);
    expect(result.bundles).toHaveLength(1);
    expect(readBundle).toHaveBeenCalledWith(file);
  });

  it('reads a lone replaydo file', async () => {
    const file = new File(['single'], 'report.replaydo');

    const result = await readBundles([file]);

    expect(result.rejected).toBe(0);
    expect(result.bundles).toHaveLength(1);
    expect(readBundle).toHaveBeenCalledWith(file);
  });

  it('reads every bundle inside an archive', async () => {
    const file = archive({ 'first.mimik': 'one', 'second.mimik': 'two', 'notes.txt': 'ignored' });

    const result = await readBundles([file]);

    expect(result.rejected).toBe(0);
    expect(result.bundles).toHaveLength(2);
  });

  it('reads replaydo files inside an archive', async () => {
    const file = archive({ 'first.replaydo': 'one', 'second.replaydo': 'two', 'notes.txt': 'ignored' });

    const result = await readBundles([file]);

    expect(result.rejected).toBe(0);
    expect(result.bundles).toHaveLength(2);
  });

  it('mixes loose bundles and archives', async () => {
    const result = await readBundles([new File(['loose'], 'loose.mimik'), archive({ 'inside.mimik': 'inside' })]);

    expect(result.bundles).toHaveLength(2);
  });

  it('rejects an archive without bundles', async () => {
    const result = await readBundles([archive({ 'notes.txt': 'nothing here' })]);

    expect(result.bundles).toHaveLength(0);
    expect(result.rejected).toBe(1);
  });

  it('rejects an unreadable archive', async () => {
    const result = await readBundles([new File(['not a zip'], 'broken.zip')]);

    expect(result.bundles).toHaveLength(0);
    expect(result.rejected).toBe(1);
  });

  it('keeps the bundles that could be read when one fails', async () => {
    readBundle
      .mockRejectedValueOnce(new Error('bad manifest'))
      .mockResolvedValueOnce({ manifest: {}, images: new Map() });

    const result = await readBundles([archive({ 'bad.mimik': 'bad', 'good.mimik': 'good' })]);

    expect(result.bundles).toHaveLength(1);
    expect(result.rejected).toBe(1);
  });
});
