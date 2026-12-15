import type { Step } from '@mimik/core/guides/types';
import { SkipOnReplayToggle } from './SkipOnReplayToggle';
import { StepSourceBadge } from './StepSourceBadge';

interface StepCardMetaProps {
  step: Step;
  readOnly?: boolean;
  onChanged?: () => void;
}

export function StepCardMeta({ step, readOnly, onChanged }: StepCardMetaProps) {
  return (
    <span className="flex min-w-0 items-center gap-2.5">
      <StepSourceBadge source={step.descriptionSource} />
      {!readOnly && <SkipOnReplayToggle step={step} onChanged={onChanged} />}
    </span>
  );
}
