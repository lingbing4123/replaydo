import { i18n } from '@mimik/core/env';
import { summarizeBundleReplay } from '@mimik/core/transfer/bundle-replay-summary';
import type { ParsedBundle } from '@mimik/core/transfer/parse';
import { AlertTriangle } from 'lucide-react';
import { useEffect, useState } from 'react';
import { importNotes } from '../lib/import-notes';

export function ImportBundlePreview({ bundle }: { bundle: ParsedBundle }) {
  const { manifest } = bundle;
  const [cover, setCover] = useState<string | null>(null);

  useEffect(() => {
    const first = manifest.screenshots[0];
    const image = first ? bundle.images.get(first.file) : undefined;
    if (!image) return;
    const url = URL.createObjectURL(image);
    setCover(url);
    return () => URL.revokeObjectURL(url);
  }, [bundle, manifest.screenshots]);

  const stepCount = manifest.steps.length;
  const notes = importNotes(manifest, summarizeBundleReplay(manifest));

  return (
    <div className="space-y-3">
      {cover && (
        <img src={cover} alt="" className="w-full rounded-lg border border-border object-cover max-h-40 bg-secondary" />
      )}

      <div>
        <div className="text-[15px] font-semibold text-foreground leading-snug">{manifest.guide.title}</div>
        <div className="text-[12px] text-muted-foreground mt-0.5">
          {stepCount === 1
            ? i18n.t('guide.stepCount', [String(stepCount)])
            : i18n.t('guide.stepCountPlural', [String(stepCount)])}
          {manifest.sourceDomain ? ` · ${manifest.sourceDomain}` : ''}
        </div>
      </div>

      {manifest.sourceDomain && (
        <div className="flex items-start gap-2.5 rounded-lg border border-border bg-secondary/50 px-3.5 py-2.5">
          <AlertTriangle size={14} className="text-accent shrink-0 mt-0.5" />
          <p className="text-[12px] text-muted-foreground leading-snug">
            {i18n.t('import.guideMeHint', [manifest.sourceDomain])}
          </p>
        </div>
      )}

      {notes.length > 0 && (
        <ul className="space-y-1 pl-1">
          {notes.map((note) => (
            <li key={note} className="text-[11.5px] text-muted-foreground leading-snug">
              · {note}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
