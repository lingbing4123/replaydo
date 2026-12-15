import { clampStepDelayMs } from '@mimik/core/replay/clamp-step-delay';
import { STEP_DELAY } from '@mimik/core/replay/step-delay';
import { Minus, Plus } from 'lucide-react';
import { i18n } from '#imports';
import { formatStepDelay } from './lib/format-step-delay';

interface StepDelayControlProps {
  ms: number;
  onChange: (ms: number) => void;
}

const BUTTON =
  'shrink-0 p-1 rounded-md transition-colors text-purple hover:text-foreground hover:bg-secondary disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:text-purple disabled:hover:bg-transparent';

export function StepDelayControl({ ms, onChange }: StepDelayControlProps) {
  return (
    <div className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground" data-step-delay={ms}>
      <span className="mr-1">{i18n.t('replay.stepDelay')}</span>
      <button
        type="button"
        onClick={() => onChange(clampStepDelayMs(ms - STEP_DELAY.stepMs))}
        disabled={ms <= STEP_DELAY.minMs}
        aria-label={i18n.t('replay.lessDelay')}
        className={BUTTON}
      >
        <Minus size={13} />
      </button>
      <span className="min-w-[3.5em] text-center text-[12px] font-semibold text-foreground tabular-nums">
        {i18n.t('replay.seconds', [formatStepDelay(ms)])}
      </span>
      <button
        type="button"
        onClick={() => onChange(clampStepDelayMs(ms + STEP_DELAY.stepMs))}
        disabled={ms >= STEP_DELAY.maxMs}
        aria-label={i18n.t('replay.moreDelay')}
        className={BUTTON}
      >
        <Plus size={13} />
      </button>
    </div>
  );
}
