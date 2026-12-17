import { i18n } from '@mimik/core/env';
import type { ParsedBundle } from '@mimik/core/transfer/parse';

export function ImportBundleList({ bundles, rejected }: { bundles: ParsedBundle[]; rejected: number }) {
  return (
    <div className="space-y-3">
      <ul className="max-h-64 space-y-1.5 overflow-y-auto pr-1">
        {bundles.map((bundle) => (
          <li
            key={`${bundle.manifest.guide.title}-${bundle.manifest.exportedAt}-${bundle.manifest.guide.createdAt}`}
            className="flex items-center justify-between gap-3 rounded-lg border border-border bg-secondary/40 px-3 py-2"
          >
            <span className="min-w-0 truncate text-[13px] font-medium text-foreground">
              {bundle.manifest.guide.title}
            </span>
            <span className="shrink-0 text-[11.5px] text-muted-foreground">
              {bundle.manifest.steps.length === 1
                ? i18n.t('guide.stepCount', [String(bundle.manifest.steps.length)])
                : i18n.t('guide.stepCountPlural', [String(bundle.manifest.steps.length)])}
            </span>
          </li>
        ))}
      </ul>
      {rejected > 0 && (
        <p className="text-[11.5px] text-muted-foreground">{i18n.t('import.someFailed', [String(rejected)])}</p>
      )}
    </div>
  );
}
