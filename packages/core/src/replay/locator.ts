import { abortableSleep } from './abortable-sleep';
import { isPainted } from './is-painted';
import { LocatorMiss } from './locator-miss';

export type LocatorStrategy = 'data-testid' | 'id' | 'aria-label' | 'role' | 'placeholder' | 'css' | 'nth-child';

type LocatorOutcome = 'not-found' | 'hidden' | 'rejected' | 'invalid';

export interface Locator {
  strategy: LocatorStrategy;
  selector: string;
  label: string;
  accepts?: (el: HTMLElement) => boolean;
}

export interface LocatorAttempt {
  strategy: LocatorStrategy;
  selector: string;
  label: string;
  outcome: LocatorOutcome;
}

interface ResolveOptions {
  timeoutMs: number;
  signal?: AbortSignal;
  pollMs?: number;
}

const DEFAULT_POLL_MS = 100;

type Found = { element: HTMLElement } | { outcome: LocatorOutcome };

function find(locator: Locator): Found {
  let nodes: NodeListOf<HTMLElement>;
  try {
    nodes = document.querySelectorAll<HTMLElement>(locator.selector);
  } catch {
    return { outcome: 'invalid' };
  }
  let hidden = false;
  let rejected = false;
  for (const node of nodes) {
    if (locator.accepts && !locator.accepts(node)) rejected = true;
    else if (!isPainted(node)) hidden = true;
    else return { element: node };
  }
  if (rejected) return { outcome: 'rejected' };
  return { outcome: hidden ? 'hidden' : 'not-found' };
}

export async function resolveFirst(
  locators: readonly Locator[],
  options: number | ResolveOptions,
): Promise<HTMLElement> {
  const settings: ResolveOptions = typeof options === 'number' ? { timeoutMs: options } : options;
  const attempts = new Map<Locator, LocatorAttempt>();
  const deadline = Date.now() + settings.timeoutMs;
  for (;;) {
    settings.signal?.throwIfAborted();
    for (const locator of locators) {
      const found = find(locator);
      if ('element' in found) return found.element;
      attempts.set(locator, {
        strategy: locator.strategy,
        selector: locator.selector,
        label: locator.label,
        outcome: found.outcome,
      });
    }
    const remaining = deadline - Date.now();
    if (remaining <= 0) break;
    await abortableSleep(Math.min(settings.pollMs ?? DEFAULT_POLL_MS, remaining), settings.signal);
  }
  throw new LocatorMiss([...attempts.values()], settings.timeoutMs);
}
