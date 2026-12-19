import { unzipSync } from 'fflate';
import { type ParsedBundle, readBundle } from './parse';
import { BUNDLE_EXTENSIONS } from './schema';

const ARCHIVE_EXTENSION = 'zip';
const MAX_ENTRIES = 5_000;
const MAX_UNPACKED_BYTES = 200 * 1024 * 1024;

export async function readBundles(files: File[]): Promise<{ bundles: ParsedBundle[]; rejected: number }> {
  const bundles: ParsedBundle[] = [];
  let rejected = 0;

  for (const file of files) {
    if (file.name.toLowerCase().endsWith(`.${ARCHIVE_EXTENSION}`)) {
      let entries: Record<string, Uint8Array>;
      let count = 0;
      let unpacked = 0;
      try {
        entries = unzipSync(new Uint8Array(await file.arrayBuffer()), {
          filter: (entry) => {
            if (!BUNDLE_EXTENSIONS.some((ext) => entry.name.toLowerCase().endsWith(`.${ext}`))) return false;
            count += 1;
            unpacked += Math.max(entry.size, entry.originalSize);
            return count <= MAX_ENTRIES && unpacked <= MAX_UNPACKED_BYTES;
          },
        });
      } catch {
        rejected += 1;
        continue;
      }

      const nested = Object.values(entries);
      if (nested.length === 0) {
        rejected += 1;
        continue;
      }

      for (const bytes of nested) {
        try {
          bundles.push(await readBundle(new Blob([bytes as unknown as BlobPart])));
        } catch {
          rejected += 1;
        }
      }
      continue;
    }

    try {
      bundles.push(await readBundle(file));
    } catch {
      rejected += 1;
    }
  }

  return { bundles, rejected };
}
