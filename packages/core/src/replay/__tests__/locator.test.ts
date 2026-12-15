// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from 'vitest';
import { type Locator, resolveFirst } from '../locator';
import { LocatorMiss } from '../locator-miss';

const SIZE = { x: 0, y: 0, width: 100, height: 40, top: 0, left: 0, right: 100, bottom: 40 };

function painted<T extends HTMLElement>(el: T): T {
  Object.defineProperty(el, 'getBoundingClientRect', { configurable: true, value: () => SIZE });
  return el;
}

function button(attributes: Record<string, string> = {}, visible = true): HTMLButtonElement {
  const el = document.createElement('button');
  for (const [name, value] of Object.entries(attributes)) el.setAttribute(name, value);
  return visible ? painted(el) : el;
}

const testId: Locator = { strategy: 'data-testid', selector: '[data-testid="save"]', label: 'save' };
const aria: Locator = { strategy: 'aria-label', selector: '[aria-label="Save"]', label: 'Save' };
const role: Locator = {
  strategy: 'role',
  selector: 'button',
  label: 'Save',
  accepts: (el) => el.getAttribute('aria-label')?.toLowerCase() === 'save',
};
const structural: Locator = { strategy: 'nth-child', selector: 'body > div:nth-child(1)', label: 'nth' };

async function failure(locators: Locator[], timeoutMs: number): Promise<LocatorMiss> {
  return (await resolveFirst(locators, { timeoutMs, pollMs: 10 }).catch((err: unknown) => err)) as LocatorMiss;
}

beforeEach(() => {
  document.body.innerHTML = '';
});

describe('resolveFirst', () => {
  it('walks the candidates in priority order', async () => {
    const tagged = button({ 'data-testid': 'save', 'aria-label': 'Save' });
    const labelled = button({ 'aria-label': 'Save' });
    document.body.append(labelled, tagged);

    expect(await resolveFirst([testId, aria, role], { timeoutMs: 50 })).toBe(tagged);
  });

  it('falls through to a weaker candidate when the stronger ones find nothing', async () => {
    const labelled = button({ 'aria-label': 'Save' });
    document.body.append(labelled);

    expect(await resolveFirst([testId, aria, role], { timeoutMs: 50 })).toBe(labelled);
  });

  it('uses the name filter of a role candidate to pick one element out of several', async () => {
    const remove = button({ 'aria-label': 'Delete' });
    const save = button({ 'aria-label': 'Save' });
    const cancel = button({ 'aria-label': 'Cancel' });
    document.body.append(remove, save, cancel);

    expect(await resolveFirst([testId, role], { timeoutMs: 50 })).toBe(save);
  });

  it('waits for the element to appear before the timeout', async () => {
    const saveButton = button({ 'aria-label': 'Save' });
    setTimeout(() => document.body.append(saveButton), 80);

    expect(await resolveFirst([aria], { timeoutMs: 600, pollMs: 20 })).toBe(saveButton);
  });

  it('keeps waiting past a hidden match until a visible one shows', async () => {
    const hidden = button({ 'aria-label': 'Save' }, false);
    const shown = button({ 'aria-label': 'Save' });
    document.body.append(hidden);
    setTimeout(() => document.body.append(shown), 60);

    expect(await resolveFirst([aria], { timeoutMs: 600, pollMs: 20 })).toBe(shown);
  });

  it('explains why every candidate failed', async () => {
    const wrongName = button({ 'aria-label': 'Delete' });
    const hidden = button({ 'aria-label': 'Save' }, false);
    document.body.append(wrongName, hidden);

    const miss = await failure([testId, aria, role, structural], 30);

    expect(miss).toBeInstanceOf(LocatorMiss);
    expect(miss.attempts.map((a) => [a.strategy, a.outcome])).toEqual([
      ['data-testid', 'not-found'],
      ['aria-label', 'hidden'],
      ['role', 'rejected'],
      ['nth-child', 'not-found'],
    ]);
    expect(miss.message).toContain('30ms');
  });

  it('reports a selector the browser cannot parse instead of throwing on the spot', async () => {
    const broken: Locator = { strategy: 'css', selector: 'a[href="unterminated', label: 'broken' };

    expect((await failure([broken], 10)).attempts[0]?.outcome).toBe('invalid');
  });

  it('stops as soon as it is aborted', async () => {
    const abort = new AbortController();
    setTimeout(() => abort.abort(), 20);
    const started = Date.now();

    const outcome = await resolveFirst([testId], { timeoutMs: 5000, pollMs: 20, signal: abort.signal }).catch(
      (err: unknown) => err,
    );

    expect((outcome as Error).name).toBe('AbortError');
    expect(Date.now() - started).toBeLessThan(1000);
  });
});
