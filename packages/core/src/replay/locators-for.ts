import type { ElementMeta } from '@/core/guides/types';
import { accessibleName } from './accessible-name';
import type { Locator, LocatorStrategy } from './locator';
import { recordedRole } from './recorded-role';
import { roleSelector } from './role-selector';

const TEST_ID_ATTRIBUTES = ['data-testid', 'data-test-id', 'data-qa'];

const UNSTABLE_ID = /[:^]|^\d+$|^(radix|mui|ember|headlessui|mat|cdk|ng)-/i;

const NAME_PREFIX_MIN = 3;

function nameMatches(has: string | null, wants: string): boolean {
  const left = has?.replace(/\s+/g, ' ').trim().toLowerCase() ?? '';
  const right = wants.replace(/\s+/g, ' ').trim().toLowerCase();
  if (!left) return false;
  if (left === right) return true;
  const shared = Math.min(left.length, right.length);
  return shared >= NAME_PREFIX_MIN && (left.startsWith(right) || right.startsWith(left));
}

export function locatorsFor(meta: ElementMeta): Locator[] {
  const attribute = (name: string, value: string) => `[${name}="${CSS.escape(value)}"]`;
  const locators: Locator[] = [];
  const add = (strategy: LocatorStrategy, selector: string, label: string, accepts?: Locator['accepts']) => {
    if (label && selector && !locators.some((locator) => locator.selector === selector)) {
      locators.push({ strategy, selector, label, ...(accepts ? { accepts } : {}) });
    }
  };

  if (meta.dataTestId) {
    add('data-testid', TEST_ID_ATTRIBUTES.map((name) => attribute(name, meta.dataTestId!)).join(', '), meta.dataTestId);
  }

  const id = meta.id ?? /^#([\w-]+)$/.exec(meta.cssSelector ?? '')?.[1];
  if (id && !UNSTABLE_ID.test(id)) add('id', `#${CSS.escape(id)}`, id);

  if (meta.ariaLabel) add('aria-label', attribute('aria-label', meta.ariaLabel), meta.ariaLabel);

  const name = meta.ariaLabel ?? meta.label ?? meta.textContent ?? meta.altText;
  const role = name ? recordedRole(meta) : null;
  if (name && role) {
    add('role', roleSelector(role), name, (el) => nameMatches(accessibleName(el), name));
  }

  if (meta.placeholder) add('placeholder', attribute('placeholder', meta.placeholder), meta.placeholder);

  const structural = meta.cssSelector?.includes(':nth-child') ?? false;
  if (meta.cssSelector && !structural) add('css', meta.cssSelector, meta.cssSelector);
  if (meta.nthChild) add('nth-child', meta.nthChild, meta.nthChild);
  if (meta.cssSelector && structural) add('nth-child', meta.cssSelector, meta.cssSelector);

  return locators;
}
