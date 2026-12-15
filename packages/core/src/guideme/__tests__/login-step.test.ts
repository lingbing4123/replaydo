import { describe, expect, it } from 'vitest';
import type { ElementMeta, Step } from '@/core/guides/types';
import { effectiveSteps } from '../effective-steps';
import { isSamePage } from '../same-page';
import { skipRuleFor } from '../step-skip';

function meta(overrides: Partial<ElementMeta> = {}): ElementMeta {
  return {
    tag: 'input',
    cssSelector: 'input',
    textContent: null,
    ariaLabel: null,
    placeholder: null,
    altText: null,
    name: null,
    role: 'input',
    inputType: 'text',
    rect: { x: 0, y: 0, width: 100, height: 20 },
    devicePixelRatio: 1,
    ...overrides,
  };
}

function step(overrides: Partial<Step> = {}): Step {
  return {
    id: 'step',
    guideId: 'guide',
    index: 0,
    description: 'Click Save',
    action: 'click',
    url: 'https://app.test/reports',
    timestamp: 0,
    elementMeta: meta(),
    ...overrides,
  };
}

describe('skipRuleFor', () => {
  it('replays every step unless a manual rule says otherwise', () => {
    const plain = step({ url: 'https://app.test/login', description: 'Type your password' });
    expect(plain.skipRule).toBeUndefined();
    expect(skipRuleFor(plain)).toBeNull();

    expect(skipRuleFor(step({ skipRule: { mode: 'manual' } }))).toEqual({ mode: 'manual' });
  });

  it('a manual decision to keep a step wins over anything stored earlier', () => {
    expect(skipRuleFor(step({ skipRule: { mode: 'manual', skip: false } }))).toBeNull();
    expect(skipRuleFor(step({ skipRule: { mode: 'manual' } }))).not.toBeNull();
  });

  it('no step is skipped for what it looks like', () => {
    const signIns = [
      step({ url: 'https://app.test/login' }),
      step({ url: 'https://sso.app.test/home' }),
      step({ description: 'Type your password' }),
      step({ elementMeta: meta({ inputType: 'password' }) }),
      step({ elementMeta: meta({ autocomplete: 'one-time-code' }) }),
      step({ elementMeta: meta({ formAction: '/api/login' }) }),
    ];
    for (const candidate of signIns) expect(skipRuleFor(candidate)).toBeNull();
    expect(effectiveSteps(signIns)).toHaveLength(signIns.length);
  });
});

describe('effectiveSteps', () => {
  const marked = step({ id: 'marked', index: 1, skipRule: { mode: 'manual' } });
  const kept = step({
    id: 'kept',
    index: 2,
    description: 'Type your password again',
    skipRule: { mode: 'manual', skip: false },
  });

  it('drops manually marked steps and keeps the rest in order', () => {
    expect(effectiveSteps([step({ id: 'a' }), marked, kept]).map((s) => s.id)).toEqual(['a', 'kept']);
  });
});

describe('isSamePage', () => {
  it('ignores the query, a trailing slash and an anchor', () => {
    expect(isSamePage('https://app.test/reports', 'https://app.test/reports/')).toBe(true);
    expect(isSamePage('https://app.test/reports?tab=open', 'https://app.test/reports?tab=paid#top')).toBe(true);
  });

  it('tells apart other pages, origins and hash routes', () => {
    expect(isSamePage('https://app.test/reports', 'https://app.test/reports/42')).toBe(false);
    expect(isSamePage('https://app.test/reports', 'https://other.test/reports')).toBe(false);
    expect(isSamePage('https://app.test/#/orders', 'https://app.test/#/invoices')).toBe(false);
    expect(isSamePage('', 'https://app.test')).toBe(false);
  });
});
