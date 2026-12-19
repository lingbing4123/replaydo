import { logger } from '@mimik/core/logger';
import { localStorage } from '@/core/env';
import { replayHolds } from '@/core/guideme/replay-holds';
import { isSamePage } from '@/core/guideme/same-page';
import { secretFieldReason } from '@/core/guideme/secret-field';
import { getSession } from '@/core/guideme/session';
import type { Step } from '@/core/guides/types';
import { ActionFailed } from '@/core/replay/action-failed';
import { LocatorMiss } from '@/core/replay/locator-miss';
import { readStepDelayMs } from '@/core/replay/read-step-delay';
import type { ReplayFailureReason } from '@/core/replay/replay-failure-reason';
import { replayPlan } from '@/core/replay/replay-plan';
import { ReplayRunner, type RunOutcome } from '@/core/replay/runner';
import { sendMessage } from '@/lib/messaging';

export interface ReplayControllerOptions {
  locateTimeoutMs?: number;
}

export class ReplayController {
  private inFlight: string | null = null;
  private abort: AbortController | null = null;
  private epoch = 0;

  constructor(private readonly options: ReplayControllerOptions = {}) {
    void this.hello();
  }

  dispose(): void {
    this.halt();
  }

  async begin(): Promise<void> {
    const ticket = ++this.epoch;
    const session = await getSession();
    const step = (await localStorage.get(['guideMeStep'])).guideMeStep ?? null;
    if (ticket !== this.epoch) return;
    if (!session?.active || !session.replay || !step || this.inFlight === step.id) return;

    this.halt();
    const abort = new AbortController();
    const stepIndex = session.activeStepIndex;
    this.abort = abort;
    this.inFlight = step.id;

    try {
      const outcome = await this.execute(step, stepIndex, abort.signal);
      if (outcome === 'done' && !abort.signal.aborted) {
        await sendMessage('guideMeStepCompleted', { stepIndex }).catch(() => {});
      }
    } catch (err) {
      if (!abort.signal.aborted) await this.report(stepIndex, err);
    } finally {
      if (this.abort === abort) {
        this.abort = null;
        this.inFlight = null;
      }
    }
  }

  halt(): void {
    this.epoch += 1;
    this.abort?.abort();
    this.abort = null;
    this.inFlight = null;
  }

  private async hello(): Promise<void> {
    const session = await getSession();
    if (session?.active && session.replay) await sendMessage('replaySync', undefined).catch(() => {});
  }

  private async execute(step: Step, stepIndex: number, signal: AbortSignal): Promise<RunOutcome> {
    const page = step.frame ? step.frame.url : step.url;
    if (!isSamePage(location.href, page)) return 'held';
    if (!step.frame && window.self !== window.top) return 'held';

    const override = (await getSession())?.replay?.inputOverrides?.[step.id];
    const supplied = override !== undefined;
    if (step.action === 'input' && supplied && override === '') throw new ActionFailed('no-value-provided');
    if (step.inputRedacted && !supplied) throw new ActionFailed('typed-text-missing');

    const plan = replayPlan(step);
    if (!plan) throw new ActionFailed('unsupported-action', step.action);
    if (plan.action === 'fill' && step.elementMeta && secretFieldReason(step.elementMeta)) {
      throw new ActionFailed('secret-field');
    }

    const { replayStepDelayMs } = await localStorage.get(['replayStepDelayMs']);
    const runner = new ReplayRunner({
      signal,
      stepDelayMs: readStepDelayMs(replayStepDelayMs),
      locateTimeoutMs: this.options.locateTimeoutMs,
      gate: async () => !replayHolds((await getSession())?.replay, stepIndex),
    });
    return runner.run(plan.action, plan.locators, null, supplied ? override : plan.value, step.assertion);
  }

  private async report(stepIndex: number, err: unknown): Promise<void> {
    const reason: ReplayFailureReason =
      err instanceof LocatorMiss ? 'locator-miss' : err instanceof ActionFailed ? err.reason : 'unsupported-action';
    if (!(err instanceof LocatorMiss || err instanceof ActionFailed)) logger.error('Replay step failed', err);
    await sendMessage('replayStepFailed', { stepIndex, reason }).catch((failure) => {
      logger.warn('Failed to report a replay failure', failure);
    });
  }
}
