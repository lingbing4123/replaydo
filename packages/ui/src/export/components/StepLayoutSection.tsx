import { i18n } from '@mimik/core/env';
import { type ExportOptions, STEP_LAYOUTS } from '@mimik/core/export/options';

interface StepLayoutSectionProps {
  value: ExportOptions['stepLayout'];
  onChange: (value: ExportOptions['stepLayout']) => void;
}

export function StepLayoutSection({ value, onChange }: StepLayoutSectionProps) {
  return (
    <div className="pt-3 border-t border-border">
      <div className="text-[12px] font-semibold text-foreground">{i18n.t('exportPreview.stepLayout')}</div>
      <div className="text-[10px] text-muted-foreground leading-snug mt-0.5">
        {i18n.t('exportPreview.stepLayoutHint')}
      </div>
      <div className="flex gap-1.5 mt-2">
        {STEP_LAYOUTS.map((layout) => (
          <button
            key={layout}
            type="button"
            aria-pressed={value === layout}
            onClick={() => onChange(layout)}
            className={`flex-1 px-2 py-1.5 rounded-lg border text-[11px] transition-colors ${
              value === layout
                ? 'border-chip-on-border bg-chip-on text-chip-on-foreground'
                : 'border-chip-border bg-chip text-muted-foreground hover:border-chip-hover-border hover:bg-chip-hover hover:text-foreground'
            }`}
          >
            {i18n.t(`exportPreview.layout_${layout}`)}
          </button>
        ))}
      </div>
    </div>
  );
}
