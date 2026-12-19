import { strToU8, zipSync } from 'fflate';
import { db } from '@/core/guides/db';
import type { Screenshot, Step } from '@/core/guides/types';
import { flattenScreenshot } from './flatten';
import type { LibraryBackupManifest, LibraryBackupScreenshot } from './library-backup-types';

const MANIFEST_PATH = 'manifest.json';
const SCREENSHOT_DIR = 'screenshots';

function withoutNarration(step: Step): Step {
  const { narratedDescription: _narratedDescription, ...rest } = step;
  return rest;
}

async function screenshotBlob(row: { blob?: Blob; src?: string }): Promise<Blob | undefined> {
  if (row.blob) return row.blob;
  if (!row.src) return undefined;
  try {
    const response = await fetch(row.src);
    return response.ok ? await response.blob() : undefined;
  } catch {
    return undefined;
  }
}

export async function exportLibraryBackup(): Promise<Blob> {
  const [guides, steps, snapshots, screenshotRows] = await Promise.all([
    db.guides.toArray(),
    db.steps.toArray(),
    db.snapshots.toArray(),
    db.screenshots.toArray(),
  ]);
  const files: Record<string, [Uint8Array, { level: 0 | 6 | 9 }]> = {};
  const manifestScreenshots: LibraryBackupScreenshot[] = [];

  for (const row of screenshotRows) {
    const blob = await screenshotBlob(row);
    if (!blob) continue;
    const full: Screenshot = { ...row, blob };
    const { meta, blob: flat } = await flattenScreenshot(full);
    const file = `${SCREENSHOT_DIR}/${meta.id}.webp`;
    files[file] = [new Uint8Array(await flat.arrayBuffer()), { level: 6 }];
    manifestScreenshots.push({
      id: meta.id,
      stepId: meta.stepId,
      file,
      mimeType: meta.mimeType,
      width: meta.width,
      height: meta.height,
      ...(meta.bounds ? { bounds: meta.bounds } : {}),
      ...(meta.pixelRatio !== undefined ? { pixelRatio: meta.pixelRatio } : {}),
      ...(meta.clickPoint ? { clickPoint: meta.clickPoint } : {}),
      ...(meta.edits ? { edits: meta.edits } : {}),
    });
  }

  const manifest: LibraryBackupManifest = {
    version: 1,
    exportedAt: Date.now(),
    guides,
    steps: steps.map(withoutNarration),
    snapshots: snapshots.map((snapshot) => ({
      ...snapshot,
      steps: snapshot.steps.map(withoutNarration),
    })),
    screenshots: manifestScreenshots,
  };
  files[MANIFEST_PATH] = [strToU8(JSON.stringify(manifest)), { level: 9 }];

  const zipped = zipSync(files);
  return new Blob([zipped as unknown as BlobPart], { type: 'application/zip' });
}
