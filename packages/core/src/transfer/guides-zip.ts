import { zipSync } from 'fflate';
import { safeFilename } from '@/core/export/download';
import type { Guide, Screenshot, Step } from '@/core/guides/types';
import { exportGuideAsBundle } from './bundle';
import { REPLAYDO_EXTENSION } from './schema';

function uniqueName(name: string, used: Set<string>): string {
  if (!used.has(name)) {
    used.add(name);
    return name;
  }
  const suffix = `.${REPLAYDO_EXTENSION}`;
  const base = name.endsWith(suffix) ? name.slice(0, -suffix.length) : name;
  let index = 2;
  let next = `${base} (${index})${suffix}`;
  while (used.has(next)) {
    index += 1;
    next = `${base} (${index})${suffix}`;
  }
  used.add(next);
  return next;
}

export async function exportGuidesAsZip(
  inputs: { guide: Guide; steps: Step[]; screenshots: Map<string, Screenshot> }[],
): Promise<Blob> {
  const files: Record<string, [Uint8Array, { level: 0 }]> = {};
  const used = new Set<string>();

  for (const { guide, steps, screenshots } of inputs) {
    const bundle = await exportGuideAsBundle(guide, steps, screenshots);
    const name = uniqueName(safeFilename(guide.title, REPLAYDO_EXTENSION), used);
    files[name] = [new Uint8Array(await bundle.arrayBuffer()), { level: 0 }];
  }

  const zipped = zipSync(files);
  return new Blob([zipped as unknown as BlobPart], { type: 'application/zip' });
}
