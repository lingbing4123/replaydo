import { Pause, Play, Square, StepForward } from 'lucide-react';
import { i18n } from '#imports';
import type { ReplayStatus } from '@/core/guideme/session';
import { StepDelayControl } from './StepDelayControl';

interface ReplayTransportProps {
  status: ReplayStatus;
  stepDelayMs: number;
  onStepDelayChange: (ms: number) => void;
  onPlay: () => void;
  onPause: () => void;
  onStep: () => void;
  onStop: () => void;
}

const CONTROL =
  'shrink-0 p-1.5 rounded-md transition-colors text-purple hover:text-foreground hover:bg-secondary disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:text-purple disabled:hover:bg-transparent';

export function ReplayTransport({
  status,
  stepDelayMs,
  onStepDelayChange,
  onPlay,
  onPause,
  onStep,
  onStop,
}: ReplayTransportProps) {
  const running = status === 'running';
  const state = status === 'running' ? 'replay.running' : status === 'paused' ? 'replay.paused' : 'guideme.needsYou';

  return (
    <div className="px-4 pb-3 flex flex-col gap-2" data-replay-state={status}>
      <div role="toolbar" aria-label={i18n.t('replay.auto')} className="flex items-center gap-1">
        <button
          type="button"
          onClick={running ? onPause : onPlay}
          className="flex items-center gap-1.5 py-1 pr-2 pl-1.5 rounded-md font-semibold text-[12px] transition-colors bg-primary text-primary-foreground hover:bg-primary/90"
        >
          {running ? <Pause size={13} /> : <Play size={13} />}
          {running ? i18n.t('replay.pause') : i18n.t('replay.play')}
        </button>
        <button
          type="button"
          onClick={onStep}
          disabled={running}
          aria-label={i18n.t('replay.step')}
          className={CONTROL}
        >
          <StepForward size={14} />
        </button>
        <button type="button" onClick={onStop} aria-label={i18n.t('replay.stop')} className={CONTROL}>
          <Square size={13} />
        </button>
        <span className="ml-auto text-[11px] font-medium text-muted-foreground truncate">{i18n.t(state)}</span>
      </div>
      <StepDelayControl ms={stepDelayMs} onChange={onStepDelayChange} />
    </div>
  );
}
