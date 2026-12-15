// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import type { ElementMeta } from '@/core/guides/types';
import { locatorsFor } from '../locators-for';

function meta(overrides: Partial<ElementMeta> = {}): ElementMeta {
  return {
    source: 'dom',
    tag: 'button',
    cssSelector: '#save.btn-primary',
    dataTestId: 'save',
    id: 'save',
    ariaLabel: 'Save report',
    textContent: 'Save',
    placeholder: null,
    altText: null,
    label: null,
    name: null,
    role: 'button',
    href: null,
    inputType: null,
    rect: { x: 0, y: 0, width: 100, height: 40 },
    devicePixelRatio: 1,
    ...overrides,
  };
}

describe('locatorsFor', () => {
  it('offers the candidates from the most stable to the least', () => {
    const strategies = locatorsFor(meta()).map((locator) => locator.strategy);

    expect(strategies).toEqual(['data-testid', 'id', 'aria-label', 'role', 'css']);
  });

  it('keeps a structural selector last, after the path recorded for it', () => {
    const strategies = locatorsFor(
      meta({
        cssSelector: 'div.card > button:nth-child(2)',
        nthChild: 'body > div:nth-child(1) > button:nth-child(2)',
      }),
    ).map((locator) => locator.strategy);

    expect(strategies).toEqual(['data-testid', 'id', 'aria-label', 'role', 'nth-child', 'nth-child']);
  });

  it('skips an id the framework generates on every load', () => {
    const locators = locatorsFor(meta({ id: ':r1:', cssSelector: 'button.save', dataTestId: null }));

    expect(locators.map((locator) => locator.strategy)).toEqual(['aria-label', 'role', 'css']);
  });

  it('reads the id back out of a selector for a step recorded before ids were stored', () => {
    const locators = locatorsFor(
      meta({ id: undefined, dataTestId: undefined, cssSelector: '#save', ariaLabel: null, textContent: null }),
    );

    expect(locators).toEqual([{ strategy: 'id', selector: '#save', label: 'save' }]);
  });

  it('builds a placeholder candidate and a textbox role for a field', () => {
    const locators = locatorsFor(
      meta({
        tag: 'input',
        cssSelector: 'input.form-control',
        dataTestId: null,
        id: null,
        ariaLabel: null,
        textContent: null,
        role: 'input',
        inputType: 'email',
        name: 'email',
        placeholder: 'you@example.com',
      }),
    );

    expect(locators.map((locator) => locator.strategy)).toEqual(['placeholder', 'css']);
  });

  it('builds a role candidate that goes by effective role and accessible name', () => {
    const explicit = document.createElement('div');
    explicit.setAttribute('role', 'button');
    explicit.textContent = 'Save';
    const save = document.createElement('button');
    save.textContent = 'Save';
    const disguised = document.createElement('button');
    disguised.setAttribute('role', 'link');
    disguised.textContent = 'Save';
    const remove = document.createElement('button');
    remove.textContent = 'Delete';
    document.body.append(explicit, save, disguised, remove);

    const [locator] = locatorsFor(meta({ dataTestId: null, id: null, ariaLabel: null, cssSelector: 'button' }));
    const accepts = locator?.accepts ?? (() => false);

    expect(locator?.strategy).toBe('role');
    const candidates = [...document.querySelectorAll<HTMLElement>(locator?.selector ?? '')];

    expect(candidates).toEqual([explicit, save, remove]);
    expect(candidates.filter((el) => accepts(el))).toEqual([explicit, save]);
  });
});
