import { isSecretInput } from '@/core/guideme/is-secret-input';
import type { StepAssertion } from '@/core/guides/types';
import { abortableSleep } from './abortable-sleep';
import { ActionFailed } from './action-failed';
import { clickElement } from './click';
import { fillField } from './fill';
import { isPainted } from './is-painted';
import type { Locator } from './locator';
import { resolveFirst } from './locator';
import { pressKey } from './press-key';
import { verifyAssertion } from './verify-assertion';

export type ReplayAction = 'click' | 'fill' | 'key' | 'nav' | 'scroll';

export type RunOutcome = 'done' | 'held';

interface RunOptions {
  stepDelayMs?: number;
  signal?: AbortSignal;
  gate?: () => Promise<boolean> | boolean;
  locateTimeoutMs?: number;
}

const DEFAULT_LOCATE_TIMEOUT_MS = 5000;
const VISIBILITY_TIMEOUT_MS = 3000;
const SETTLE_POLL_MS = 50;
const SETTLE_FALLBACK_MS = 120;

function frames(count: number): Promise<void> {
  return new Promise((resolve) => {
    const tick = () => (--count <= 0 ? resolve() : requestAnimationFrame(tick));
    requestAnimationFrame(tick);
  });
}

export class ReplayRunner {
  constructor(private readonly options: RunOptions = {}) {}

  get signal(): AbortSignal | undefined {
    return this.options.signal;
  }

  async run(
    action: ReplayAction,
    locators: readonly Locator[],
    target: HTMLElement | null = null,
    value?: string,
    assertion?: StepAssertion,
  ): Promise<RunOutcome> {
    const { signal } = this.options;
    signal?.throwIfAborted();
    if (!(await this.released())) return 'held';
    if (this.options.stepDelayMs) await abortableSleep(this.options.stepDelayMs, signal);

    if (action === 'nav') {
      if (!value) throw new ActionFailed('unsupported-action', 'nav without a url');
      location.assign(value);
      return 'done';
    }

    const el = target ?? (await resolveFirst(locators, { timeoutMs: this.locateTimeoutMs, signal }));
    el.scrollIntoView({ block: 'center' });
    await this.untilPainted(el);
    if (!(await this.released())) return 'held';
    signal?.throwIfAborted();

    switch (action) {
      case 'click':
        clickElement(el);
        break;
      case 'fill':
        if (isSecretInput(el)) throw new ActionFailed('secret-field');
        fillField(el, value ?? '');
        break;
      case 'key':
        pressKey(el, value ?? '');
        break;
      case 'scroll':
        break;
    }
    if (assertion && !verifyAssertion(el, assertion)) throw new ActionFailed('assertion-failed');
    return 'done';
  }

  private get locateTimeoutMs(): number {
    return this.options.locateTimeoutMs ?? DEFAULT_LOCATE_TIMEOUT_MS;
  }

  private async released(): Promise<boolean> {
    return this.options.gate ? await this.options.gate() : true;
  }

  private async untilPainted(el: HTMLElement): Promise<void> {
    const deadline = Date.now() + VISIBILITY_TIMEOUT_MS;
    while (!isPainted(el)) {
      if (Date.now() >= deadline) throw new ActionFailed('not-visible');
      await abortableSleep(SETTLE_POLL_MS, this.options.signal);
    }
    await Promise.race([frames(2), abortableSleep(SETTLE_FALLBACK_MS)]);
  }
}
