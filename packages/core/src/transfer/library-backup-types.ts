import type { Guide, ScreenshotBounds, Snapshot, Step } from '@/core/guides/types';
import type { ScreenshotEdits } from '@/core/screenshot/types';

export interface LibraryBackupScreenshot {
  id: string;
  stepId: string;
  file: string;
  mimeType: string;
  width: number;
  height: number;
  bounds?: ScreenshotBounds;
  pixelRatio?: number;
  clickPoint?: { x: number; y: number };
  edits?: ScreenshotEdits;
}

export interface LibraryBackupManifest {
  version: number;
  exportedAt: number;
  guides: Guide[];
  steps: Step[];
  snapshots: Snapshot[];
  screenshots: LibraryBackupScreenshot[];
}

export interface LibraryBackup {
  manifest: LibraryBackupManifest;
  images: Map<string, Blob>;
}
