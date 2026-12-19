import { strFromU8, unzipSync } from 'fflate';
import type { LibraryBackup } from './library-backup-types';
import { parseLibraryBackup } from './parse-library-backup';
import { BundleError } from './schema';

const MANIFEST_PATH = 'manifest.json';
const MAX_FILE_BYTES = 200 * 1024 * 1024;
const MAX_UNPACKED_BYTES = 500 * 1024 * 1024;
const MAX_ENTRIES = 20_000;

export async function readLibraryBackup(file: Blob): Promise<LibraryBackup> {
  if (file.size > MAX_FILE_BYTES) throw new BundleError('unreadable', 'backup is implausibly large');

  let entries: Record<string, Uint8Array>;
  try {
    let unpacked = 0;
    let count = 0;
    entries = unzipSync(new Uint8Array(await file.arrayBuffer()), {
      filter: (entry) => {
        count += 1;
        unpacked += Math.max(entry.originalSize, entry.size);
        if (count > MAX_ENTRIES || unpacked > MAX_UNPACKED_BYTES) throw new Error('backup is implausibly large');
        return true;
      },
    });
  } catch {
    throw new BundleError('unreadable', 'file could not be unzipped');
  }

  const manifestEntry = entries[MANIFEST_PATH];
  if (!manifestEntry) throw new BundleError('not-a-bundle', `no ${MANIFEST_PATH} in the backup`);

  let raw: unknown;
  try {
    raw = JSON.parse(strFromU8(manifestEntry));
  } catch {
    throw new BundleError('not-a-bundle', `${MANIFEST_PATH} is not valid JSON`);
  }

  const manifest = parseLibraryBackup(raw);
  const images = new Map<string, Blob>();
  for (const shot of manifest.screenshots) {
    const entry = entries[shot.file];
    if (entry) images.set(shot.file, new Blob([entry as unknown as BlobPart], { type: shot.mimeType }));
  }
  return { manifest, images };
}
