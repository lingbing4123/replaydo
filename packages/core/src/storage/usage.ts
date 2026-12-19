import { db } from '@/core/guides/db';

export interface StorageUsage {
  guides: number;
  trashedGuides: number;
  steps: number;
  screenshots: number;
  screenshotBytes: number;
  snapshots: number;
  snapshotBytes: number;
  transcripts: number;
  transcriptBytes: number;
  voiceClips: number;
  voiceClipBytes: number;
  otherBytes: number;
  totalBytes: number;
}

export async function storageUsage(): Promise<StorageUsage> {
  const [guides, steps, screenshots, snapshots, transcripts, voiceClips] = await Promise.all([
    db.guides.toArray(),
    db.steps.toArray(),
    db.screenshots.toArray(),
    db.snapshots.toArray(),
    db.transcripts.toArray(),
    db.voiceClips.toArray(),
  ]);
  const screenshotBytes = screenshots.reduce((sum, row) => sum + (row.blob?.size ?? row.src?.length ?? 0), 0);
  const snapshotBytes = snapshots.reduce((sum, row) => sum + JSON.stringify(row).length * 2, 0);
  const transcriptBytes = transcripts.reduce((sum, row) => sum + JSON.stringify(row).length * 2, 0);
  const voiceClipBytes = voiceClips.reduce((sum, row) => sum + row.bytes.byteLength, 0);
  const otherBytes =
    guides.reduce((sum, row) => sum + JSON.stringify(row).length * 2, 0) +
    steps.reduce((sum, row) => sum + JSON.stringify(row).length * 2, 0);
  return {
    guides: guides.length,
    trashedGuides: guides.filter((guide) => guide.deletedAt != null).length,
    steps: steps.length,
    screenshots: screenshots.length,
    screenshotBytes,
    snapshots: snapshots.length,
    snapshotBytes,
    transcripts: transcripts.length,
    transcriptBytes,
    voiceClips: voiceClips.length,
    voiceClipBytes,
    otherBytes,
    totalBytes: screenshotBytes + snapshotBytes + transcriptBytes + voiceClipBytes + otherBytes,
  };
}
