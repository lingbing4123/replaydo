import { i18n } from '@mimik/core/env';
import { type ExportOptions, IMAGE_QUALITIES, type ImageQuality } from '@mimik/core/export/options';

interface ImageQualitySectionProps {
  value: ImageQuality;
  onChange: (value: ExportOptions['imageQuality']) => void;
}

export function ImageQualitySection({ value, onChange }: ImageQualitySectionProps) {
  return (
    <div className="pt-3 border-t border-border">
      <div className="text-[12px] font-semibold text-foreground">{i18n.t('exportPreview.imageQuality')}</div>
      <div className="text-[10px] text-muted-foreground leading-snug mt-0.5">
        {i18n.t('exportPreview.imageQualityHint')}
      </div>
      <div className="flex gap-1.5 mt-2">
        {IMAGE_QUALITIES.map((quality) => (
          <button
            key={quality}
            type="button"
            aria-pressed={value === quality}
            onClick={() => onChange(quality)}
            className={`flex-1 px-2 py-1.5 rounded-lg border text-[11px] transition-colors ${
              value === quality
                ? 'border-chip-on-border bg-chip-on text-chip-on-foreground'
                : 'border-chip-border bg-chip text-muted-foreground hover:border-chip-hover-border hover:bg-chip-hover hover:text-foreground'
            }`}
          >
            {i18n.t(`exportPreview.quality_${quality}`)}
          </button>
        ))}
      </div>
    </div>
  );
}
