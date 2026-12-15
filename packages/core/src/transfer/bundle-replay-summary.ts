import { isReplayable } from '@/core/guideme/session';
import { inputWasRedacted } from './redacted-input';
import type { BundleManifest } from './schema';

export interface BundleReplaySummary {
  steps: number;
  replayable: number;
  typingByHand: number;
}

export function summarizeBundleReplay(manifest: BundleManifest): BundleReplaySummary {
  const summary: BundleReplaySummary = { steps: 0, replayable: 0, typingByHand: 0 };
  for (const step of manifest.steps) {
    if (step.blockType !== undefined) continue;
    summary.steps += 1;
    if (isReplayable(step)) summary.replayable += 1;
    if (inputWasRedacted(step, manifest.redacted.inputValues)) summary.typingByHand += 1;
  }
  return summary;
}
