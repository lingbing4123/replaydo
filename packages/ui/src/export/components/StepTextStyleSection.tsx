import { i18n } from '@mimik/core/env';
import { type ExportOptions, STEP_TEXT_STYLES } from '@mimik/core/export/options';

interface StepTextStyleSectionProps {
  value: ExportOptions['stepTextStyle'];
  onChange: (value: ExportOptions['stepTextStyle']) => void;
}

export function StepTextStyleSection({ value, onChange }: StepTextStyleSectionProps) {
  return (
    <div className="pt-3 border-t border-border">
      <div className="text-[12px] font-semibold text-foreground">{i18n.t('exportPreview.stepTextStyle')}</div>
      <div className="text-[10px] text-muted-foreground leading-snug mt-0.5">
        {i18n.t('exportPreview.stepTextStyleHint')}
      </div>
      <div className="grid grid-cols-3 gap-1.5 mt-2">
        {STEP_TEXT_STYLES.map((style) => (
          <button
            key={style}
            type="button"
            aria-pressed={value === style}
            onClick={() => onChange(style)}
            className={`px-2 py-1.5 rounded-lg border text-[11px] transition-colors ${
              value === style
                ? 'border-chip-on-border bg-chip-on text-chip-on-foreground'
                : 'border-chip-border bg-chip text-muted-foreground hover:border-chip-hover-border hover:bg-chip-hover hover:text-foreground'
            }`}
          >
            {i18n.t(`exportPreview.textStyle_${style}`)}
          </button>
        ))}
      </div>
    </div>
  );
}
