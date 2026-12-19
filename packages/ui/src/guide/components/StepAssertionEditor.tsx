import { i18n } from '@mimik/core/env';
import { setStepAssertion } from '@mimik/core/guides/service';
import type { Step, StepAssertion, StepAssertionKind } from '@mimik/core/guides/types';
import { logger } from '@mimik/core/logger';
import { useEffect, useState } from 'react';
import { Input } from '../../components/ui/input';

interface StepAssertionEditorProps {
  step: Step;
  onChanged?: () => void;
}

const KINDS: StepAssertionKind[] = ['exists', 'text-equals', 'text-contains', 'value-equals'];

export function StepAssertionEditor({ step, onChanged }: StepAssertionEditorProps) {
  const [kind, setKind] = useState<StepAssertionKind | ''>(step.assertion?.kind ?? '');
  const [value, setValue] = useState(step.assertion?.value ?? '');

  useEffect(() => {
    setKind(step.assertion?.kind ?? '');
    setValue(step.assertion?.value ?? '');
  }, [step.assertion?.kind, step.assertion?.value]);

  const save = async (next: StepAssertion | undefined) => {
    try {
      await setStepAssertion(step.id, next);
      onChanged?.();
    } catch (err) {
      logger.error(' Could not save the step assertion', err);
    }
  };

  const changeKind = (next: StepAssertionKind | '') => {
    setKind(next);
    if (!next) {
      void save(undefined);
      return;
    }
    void save(next === 'exists' ? { kind: next } : { kind: next, value });
  };

  const commitValue = () => {
    if (!kind || kind === 'exists') return;
    if (value === (step.assertion?.value ?? '')) return;
    void save({ kind, value });
  };

  return (
    <div className="mt-1.5 flex items-center gap-1.5">
      <select
        value={kind}
        onChange={(event) => changeKind(event.target.value as StepAssertionKind | '')}
        aria-label={i18n.t('editor.assertion')}
        className="h-7 shrink-0 rounded-md border border-border bg-card px-1.5 text-[11px] text-foreground outline-none focus-visible:border-ring"
      >
        <option value="">{i18n.t('editor.assertionNone')}</option>
        {KINDS.map((item) => (
          <option key={item} value={item}>
            {i18n.t(`editor.assertion_${item}`)}
          </option>
        ))}
      </select>
      {kind && kind !== 'exists' && (
        <Input
          value={value}
          onChange={(event) => setValue(event.target.value)}
          onBlur={commitValue}
          placeholder={i18n.t('editor.assertionValuePlaceholder')}
          aria-label={i18n.t('editor.assertionValuePlaceholder')}
          className="h-7 flex-1 rounded-md border-border !text-[11px]"
        />
      )}
    </div>
  );
}
