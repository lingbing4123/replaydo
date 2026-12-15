import { client, i18n } from '@mimik/core/env';
import { skipRuleForToggle } from '@mimik/core/guideme/skip-rule-toggle';
import { skipRuleFor } from '@mimik/core/guideme/step-skip';
import { setStepSkipRule } from '@mimik/core/guides/service';
import type { Step } from '@mimik/core/guides/types';
import { logger } from '@mimik/core/logger';
import { useState } from 'react';
import { Switch } from '../../common/components/Switch';

interface SkipOnReplayToggleProps {
  step: Step;
  onChanged?: () => void;
}

export function SkipOnReplayToggle({ step, onChanged }: SkipOnReplayToggleProps) {
  const [pending, setPending] = useState(false);
  if (client() !== 'extension') return null;

  const text = i18n.t('editor.skipOnReplay');
  const change = async (skip: boolean) => {
    setPending(true);
    try {
      await setStepSkipRule(step.id, skipRuleForToggle(skip));
      onChanged?.();
    } catch (err) {
      logger.error(' Could not save the skip rule', err);
    } finally {
      setPending(false);
    }
  };

  return (
    <span className="flex min-w-0 items-center gap-1.5 text-[11px] text-muted-foreground">
      <Switch checked={skipRuleFor(step) !== null} disabled={pending} label={text} onChange={change} />
      <span className="truncate">{text}</span>
    </span>
  );
}
