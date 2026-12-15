import { i18n } from '@mimik/core/env';
import type { BundleReplaySummary } from '@mimik/core/transfer/bundle-replay-summary';
import type { BundleManifest } from '@mimik/core/transfer/schema';

function replayNote(replay: BundleReplaySummary): string | null {
  if (replay.steps === 0) return null;
  if (replay.replayable === replay.steps) return i18n.t('import.noteAllReplayable', [String(replay.steps)]);
  return i18n.t('import.noteSomeReplayable', [String(replay.replayable), String(replay.steps)]);
}

export function importNotes(manifest: BundleManifest, replay: BundleReplaySummary): string[] {
  const { redacted } = manifest;
  const typing = replay.typingByHand > 0 ? i18n.t('import.noteInputsReplay', [String(replay.typingByHand)]) : null;
  const notes = [
    replayNote(replay),
    typing,
    redacted.screenshots ? i18n.t('import.noteRedacted') : null,
    redacted.inputValues ? i18n.t('import.noteInputs') : null,
    redacted.urls === 'path' ? i18n.t('import.noteUrls') : null,
    redacted.urls === 'origin' ? i18n.t('import.noteUrlsOrigin') : null,
  ];
  return notes.filter((note): note is string => note !== null);
}
