import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Step } from '@/core/guides/types';

const { posted } = vi.hoisted(() => {
  const posted: unknown[] = [];
  globalThis.BroadcastChannel = class {
    postMessage(message: unknown) {
      posted.push(message);
    }
    addEventListener() {}
    removeEventListener() {}
    close() {}
  } as unknown as typeof BroadcastChannel;
  return { posted };
});

import { db } from '../db';
import { setStepSkipRule } from '../service';

const step: Step = {
  id: 'step-1',
  guideId: 'guide-1',
  index: 0,
  description: 'Open reports',
  action: 'click',
  url: 'https://app.test/reports',
  timestamp: 0,
};

describe('setStepSkipRule', () => {
  beforeEach(async () => {
    await db.steps.bulkPut([step]);
  });

  it('stores a manual rule without touching anything else on the step', async () => {
    await setStepSkipRule('step-1', { mode: 'manual' });

    expect(await db.steps.get('step-1')).toEqual({ ...step, skipRule: { mode: 'manual' } });
  });

  it('clears the rule when asked, leaving no empty key behind', async () => {
    await setStepSkipRule('step-1', { mode: 'manual', skip: false });
    await setStepSkipRule('step-1', undefined);

    const stored = await db.steps.get('step-1');
    expect(stored).toEqual(step);
    expect(stored).not.toHaveProperty('skipRule');
  });

  it('tells the other views once per change and stays quiet for a step that is gone', async () => {
    const changes = () =>
      posted.filter((message) => typeof message === 'object' && message !== null && 'type' in message);
    posted.length = 0;

    await setStepSkipRule('missing', { mode: 'manual' });
    expect(changes()).toEqual([]);

    await setStepSkipRule('step-1', { mode: 'manual' });
    expect(changes()).toEqual([{ type: 'mutated' }]);
  });
});
