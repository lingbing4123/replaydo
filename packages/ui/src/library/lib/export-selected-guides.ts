import { i18n } from '@mimik/core/env';
import { downloadBlob, safeFilename } from '@mimik/core/export/download';
import { getGuide } from '@mimik/core/guides/service';
import { exportGuidesAsZip } from '@mimik/core/transfer/guides-zip';

export async function exportSelectedGuides(ids: string[]): Promise<void> {
  const inputs: NonNullable<Awaited<ReturnType<typeof getGuide>>>[] = [];
  for (const id of ids) {
    const data = await getGuide(id);
    if (data) inputs.push(data);
  }
  if (inputs.length === 0) return;
  const blob = await exportGuidesAsZip(inputs);
  downloadBlob(blob, safeFilename(i18n.t('library.bundleArchiveName'), 'zip'));
}
