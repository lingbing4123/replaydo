import { Circle, CircleDot } from 'lucide-react';
import { i18n } from '#imports';

interface StepBreakpointButtonProps {
  stepIndex: number;
  on: boolean;
  onToggle: (stepIndex: number, on: boolean) => void;
}

export function StepBreakpointButton({ stepIndex, on, onToggle }: StepBreakpointButtonProps) {
  const label = on ? i18n.t('replay.breakpointOff') : i18n.t('replay.breakpoint');

  return (
    <button
      type="button"
      onClick={() => onToggle(stepIndex, !on)}
      aria-pressed={on}
      aria-label={label}
      title={label}
      className={`shrink-0 p-1 mt-0.5 rounded transition-colors hover:bg-secondary ${
        on ? 'text-accent' : 'text-border hover:text-accent'
      }`}
    >
      {on ? <CircleDot size={13} /> : <Circle size={13} />}
    </button>
  );
}
