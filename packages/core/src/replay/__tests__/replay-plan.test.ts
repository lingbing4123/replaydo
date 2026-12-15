import { describe, expect, it } from 'vitest';
import type { Step } from '@/core/guides/types';
import { replayPlan } from '../replay-plan';

function step(overrides: Partial<Step> = {}): Step {
  return {
    id: 'step',
    guideId: 'guide',
    index: 0,
    description: 'Click Save',
    action: 'click',
    url: 'https://app.test/reports',
    timestamp: 0,
    elementMeta: {
      source: 'dom',
      tag: 'button',
      cssSelector: '#save',
      textContent: 'Save',
      ariaLabel: null,
      placeholder: null,
      altText: null,
      name: null,
      role: 'button',
      rect: { x: 0, y: 0, width: 100, height: 40 },
      devicePixelRatio: 1,
    },
    ...overrides,
  };
}

describe('replayPlan', () => {
  it('maps a click, a typing step, a key press and a navigation onto runner actions', () => {
    expect(replayPlan(step())).toMatchObject({ action: 'click' });
    expect(replayPlan(step({ action: 'input', inputValue: 'Ada' }))).toMatchObject({ action: 'fill', value: 'Ada' });
    expect(replayPlan(step({ action: 'input' }))).toMatchObject({ action: 'fill', value: '' });
    expect(replayPlan(step({ action: 'keydown:Ctrl+Enter' }))).toMatchObject({ action: 'key', value: 'Ctrl+Enter' });
    expect(replayPlan(step({ action: 'navigate', url: 'https://app.test/home' }))).toMatchObject({
      action: 'nav',
      value: 'https://app.test/home',
    });
  });

  it('computes the locators for a step that never stored any', () => {
    const plan = replayPlan(step());

    expect(plan?.locators.map((locator) => locator.strategy)).toEqual(['id', 'role']);
  });

  it('refuses what cannot be replayed on its own', () => {
    const meta = step().elementMeta!;

    expect(replayPlan(step({ action: 'dialog:alert' }))).toBeNull();
    expect(replayPlan(step({ action: 'drag' }))).toBeNull();
    expect(replayPlan(step({ action: 'paste' }))).toBeNull();
    expect(replayPlan(step({ elementMeta: undefined }))).toBeNull();
    expect(replayPlan(step({ elementMeta: { ...meta, source: 'uia' } }))).toBeNull();
  });
});
