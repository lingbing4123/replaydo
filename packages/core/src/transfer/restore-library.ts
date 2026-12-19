import { db } from '@/core/guides/db';
import { notifyGuidesChanged } from '@/core/guides/dexie-store';
import type { Guide, Screenshot, Snapshot, Step } from '@/core/guides/types';
import { readLibraryBackup } from './read-library-backup';

export async function restoreLibraryBackup(file: Blob): Promise<{ guides: number }> {
  const { manifest, images } = await readLibraryBackup(file);
  const now = Date.now();
  const guideIdMap = new Map<string, string>(manifest.guides.map((guide) => [guide.id, crypto.randomUUID()]));
  const stepIdMap = new Map<string, string>(manifest.steps.map((step) => [step.id, crypto.randomUUID()]));
  const screenshotIdMap = new Map<string, string>(manifest.screenshots.map((shot) => [shot.id, crypto.randomUUID()]));

  const guides: Guide[] = manifest.guides.map((guide) => ({
    ...guide,
    id: guideIdMap.get(guide.id)!,
    stepIds: guide.stepIds.map((id) => stepIdMap.get(id)).filter((id): id is string => !!id),
    updatedAt: now,
  }));

  const steps: Step[] = manifest.steps
    .filter((step) => guideIdMap.has(step.guideId))
    .map((step) => ({
      ...step,
      id: stepIdMap.get(step.id)!,
      guideId: guideIdMap.get(step.guideId)!,
      screenshotId: step.screenshotId ? screenshotIdMap.get(step.screenshotId) : undefined,
    }));

  const screenshots: Screenshot[] = [];
  for (const shot of manifest.screenshots) {
    const blob = images.get(shot.file);
    const stepId = stepIdMap.get(shot.stepId);
    if (!blob || !stepId) continue;
    const { file: _file, ...rest } = shot;
    screenshots.push({ ...rest, id: screenshotIdMap.get(shot.id)!, stepId, blob });
  }

  const snapshots: Snapshot[] = manifest.snapshots
    .filter((snapshot) => guideIdMap.has(snapshot.guideId))
    .map((snapshot) => ({
      ...snapshot,
      id: crypto.randomUUID(),
      guideId: guideIdMap.get(snapshot.guideId)!,
      stepIds: snapshot.stepIds.map((id) => stepIdMap.get(id)).filter((id): id is string => !!id),
      steps: snapshot.steps.map((step) => ({
        ...step,
        id: stepIdMap.get(step.id) ?? step.id,
        guideId: guideIdMap.get(step.guideId) ?? guideIdMap.get(snapshot.guideId)!,
        screenshotId: step.screenshotId ? screenshotIdMap.get(step.screenshotId) : undefined,
      })),
      screenshots: snapshot.screenshots.map((shot) => ({
        ...shot,
        id: screenshotIdMap.get(shot.id) ?? shot.id,
        stepId: stepIdMap.get(shot.stepId) ?? shot.stepId,
      })),
    }));

  await db.transaction('rw', db.guides, db.steps, db.screenshots, db.snapshots, async () => {
    if (guides.length > 0) await db.guides.bulkAdd(guides);
    if (steps.length > 0) await db.steps.bulkAdd(steps);
    if (screenshots.length > 0) await db.screenshots.bulkAdd(screenshots);
    if (snapshots.length > 0) await db.snapshots.bulkAdd(snapshots);
  });
  if (guides.length > 0) notifyGuidesChanged({ type: 'mutated' });
  return { guides: guides.length };
}
