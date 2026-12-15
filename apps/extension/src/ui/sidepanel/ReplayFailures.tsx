import { Hand, TriangleAlert } from 'lucide-react';
import { i18n } from '#imports';
import type { ReplayFailure } from '@/core/guideme/session';
import type { Step } from '@/core/guides/types';
import { replayReasonLabel } from './lib/replay-reason';

interface ReplayFailuresProps {
  failures: ReplayFailure[];
  steps: Step[];
  onGoTo: (stepIndex: number) => void;
}

export function ReplayFailures({ failures, steps, onGoTo }: ReplayFailuresProps) {
  if (failures.length === 0) return null;

  return (
    <div className="mx-4 mb-3 rounded-lg bg-secondary p-3" data-replay-failures>
      <p className="flex items-center gap-1.5 text-[12px] font-semibold text-foreground">
        <TriangleAlert size={14} className="shrink-0 text-accent" />
        {i18n.t('replay.failed')}
      </p>
      <div className="mt-1.5 flex flex-col gap-2">
        {failures.map((failure) => {
          const step = steps[failure.stepIndex];
          if (!step) return null;
          return (
            <div key={failure.stepIndex} className="flex items-start gap-2.5" data-replay-failure={failure.stepIndex}>
              <span className="flex-1 min-w-0">
                <span className="block text-[13px] leading-snug text-foreground">{step.description}</span>
                <span className="block text-[11px] leading-snug text-muted-foreground">
                  {replayReasonLabel(failure.reason)}
                </span>
              </span>
              <button
                type="button"
                onClick={() => onGoTo(failure.stepIndex)}
                className="shrink-0 flex items-center gap-1 mt-0.5 text-[11px] font-medium text-purple hover:text-foreground"
              >
                <Hand size={12} />
                {i18n.t('replay.redo')}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
