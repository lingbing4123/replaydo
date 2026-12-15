import { ScreenshotView } from '@mimik/ui';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { useState } from 'react';
import { i18n } from '#imports';
import type { Screenshot, Step } from '@/core/guides/types';

interface SkippedStepsProps {
  steps: Step[];
  numbers: Map<string, number>;
  screenshots: Map<string, Screenshot>;
}

export function SkippedSteps({ steps, numbers, screenshots }: SkippedStepsProps) {
  const [open, setOpen] = useState(false);

  return (
    <div className="mb-3 rounded-2xl border border-border overflow-hidden" data-skipped-steps>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        className="w-full flex items-center gap-1.5 px-4 py-2.5 text-left text-[12px] font-medium text-muted-foreground hover:bg-secondary/50 transition-colors"
      >
        {open ? <ChevronDown size={14} className="shrink-0" /> : <ChevronRight size={14} className="shrink-0" />}
        {i18n.t('guideme.skipped', [String(steps.length)])}
      </button>
      {open && (
        <div className="px-4 pb-3 flex flex-col gap-3">
          {steps.map((step) => {
            const screenshot = screenshots.get(step.id);
            return (
              <div key={step.id} className="flex items-start gap-2.5" data-skipped-step={step.id}>
                <span className="shrink-0 w-5 h-5 rounded-full border-2 border-border flex items-center justify-center text-[10px] font-medium text-muted-foreground mt-0.5">
                  {numbers.get(step.id) ?? 0}
                </span>
                <div className="flex-1 min-w-0">
                  <p className="text-[13px] leading-snug text-muted-foreground">{step.description}</p>
                  {screenshot && (
                    <ScreenshotView
                      key={screenshot.id}
                      screenshot={screenshot}
                      alt={step.description}
                      crop
                      readOnly
                      className="mt-2 rounded-lg border border-border"
                    />
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
