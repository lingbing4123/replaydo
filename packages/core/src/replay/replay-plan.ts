import { isReplayable } from '@/core/guideme/session';
import type { Step } from '@/core/guides/types';
import type { Locator } from './locator';
import { locatorsFor } from './locators-for';
import type { ReplayAction } from './runner';

const KEY_ACTION = 'keydown:';

interface ReplayPlan {
  action: ReplayAction;
  locators: Locator[];
  value?: string;
}

export function replayPlan(step: Step): ReplayPlan | null {
  const meta = step.elementMeta;
  if (!meta || !isReplayable(step)) return null;
  const locators = locatorsFor(meta);
  if (step.action === 'click') return { action: 'click', locators };
  if (step.action === 'input') return { action: 'fill', locators, value: step.inputValue ?? '' };
  if (step.action === 'navigate') return { action: 'nav', locators, value: step.url };
  if (step.action.startsWith(KEY_ACTION))
    return { action: 'key', locators, value: step.action.slice(KEY_ACTION.length) };
  return null;
}
