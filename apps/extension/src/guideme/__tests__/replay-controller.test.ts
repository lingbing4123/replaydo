// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { initialReplay } from '@/core/guideme/initial-replay';
import { type GuideMeSession, type ReplayState, SESSION_KEY, STEP_KEY } from '@/core/guideme/session';
import type { ElementMeta, Step } from '@/core/guides/types';
import { sendMessage } from '@/lib/messaging';
import { ReplayController } from '../replay-controller';

vi.mock('@/lib/messaging', () => ({ sendMessage: vi.fn().mockResolvedValue(undefined) }));
vi.mock('@mimik/core/logger', () => ({ logger: { info: vi.fn(), debug: vi.fn(), warn: vi.fn(), error: vi.fn() } }));

const SIZE = { x: 0, y: 0, width: 100, height: 40, top: 0, left: 0, right: 100, bottom: 40 };

function painted<T extends HTMLElement>(markup: string): T {
  const host = document.createElement('div');
  host.innerHTML = markup;
  const el = host.firstElementChild as T;
  Object.defineProperty(el, 'getBoundingClientRect', { configurable: true, value: () => SIZE });
  document.body.append(el);
  return el;
}

function step(overrides: Partial<Step> = {}): Step {
  const elementMeta: ElementMeta = {
    source: 'dom',
    tag: 'button',
    cssSelector: '[data-testid="save"]',
    textContent: 'Save',
    ariaLabel: 'Save',
    placeholder: null,
    altText: null,
    name: null,
    role: 'button',
    inputType: null,
    dataTestId: 'save',
    rect: SIZE,
    devicePixelRatio: 1,
  };
  return {
    id: 'step-1',
    guideId: 'guide-1',
    index: 0,
    description: 'Click Save',
    action: 'click',
    url: location.href,
    timestamp: 0,
    elementMeta,
    ...overrides,
  };
}

async function play(
  stepInPlay: Step,
  replay: ReplayState | null = initialReplay(),
  extra: Partial<GuideMeSession> = {},
) {
  const session: GuideMeSession = {
    guideId: 'guide-1',
    activeStepIndex: 0,
    totalSteps: 2,
    active: true,
    ...(replay ? { replay } : {}),
    ...extra,
  };
  await fakeBrowser.storage.local.set({ [SESSION_KEY]: session, [STEP_KEY]: stepInPlay });
}

const sent = (name: string) => vi.mocked(sendMessage).mock.calls.filter(([message]) => message === name);

async function start(stepInPlay: Step, replay?: ReplayState | null, extra?: Partial<GuideMeSession>) {
  await play(stepInPlay, replay, extra);
  const controller = new ReplayController({ locateTimeoutMs: 120 });
  await controller.begin();
  return controller;
}

beforeEach(async () => {
  vi.clearAllMocks();
  await fakeBrowser.storage.local.clear();
  await fakeBrowser.storage.local.set({ replayStepDelayMs: 0 });
  document.body.innerHTML = '';
});

async function clickTimed() {
  const button = painted<HTMLButtonElement>('<button data-testid="save">Save</button>');
  const clicks = vi.fn();
  button.addEventListener('click', clicks);
  const started = performance.now();
  await start(step());
  return { clicks, waited: performance.now() - started };
}

describe('ReplayController', () => {
  it('says hello when it loads into a page while a replay is running', async () => {
    await play(step());
    void new ReplayController({ locateTimeoutMs: 120 });

    await vi.waitFor(() => expect(sent('replaySync')).toHaveLength(1));
  });

  it('stays quiet on load while Guide Me is in charge', async () => {
    await play(step(), null);
    void new ReplayController({ locateTimeoutMs: 120 });
    await new Promise((resolve) => setTimeout(resolve, 30));

    expect(sent('replaySync')).toHaveLength(0);
  });

  it('waits the default second before a step when no delay was saved', async () => {
    await fakeBrowser.storage.local.remove('replayStepDelayMs');

    const { clicks, waited } = await clickTimed();

    expect(clicks).toHaveBeenCalledTimes(1);
    expect(waited).toBeGreaterThanOrEqual(900);
  });

  it('waits the delay that was saved', async () => {
    await fakeBrowser.storage.local.set({ replayStepDelayMs: 400 });

    const { clicks, waited } = await clickTimed();

    expect(clicks).toHaveBeenCalledTimes(1);
    expect(waited).toBeGreaterThanOrEqual(350);
    expect(waited).toBeLessThan(950);
  });

  it('runs the step and reports it done', async () => {
    const button = painted<HTMLButtonElement>('<button data-testid="save">Save</button>');
    const clicks = vi.fn();
    button.addEventListener('click', clicks);

    await start(step());

    expect(clicks).toHaveBeenCalledTimes(1);
    expect(sent('guideMeStepCompleted')).toEqual([['guideMeStepCompleted', { stepIndex: 0 }]]);
    expect(sent('replayStepFailed')).toHaveLength(0);
  });

  it('never acts on a page other than the one the step was recorded on', async () => {
    const button = painted<HTMLButtonElement>('<button data-testid="save">Save</button>');
    const clicks = vi.fn();
    button.addEventListener('click', clicks);

    await start(step({ url: 'https://other.test/settings' }));

    expect(clicks).not.toHaveBeenCalled();
    expect(sent('guideMeStepCompleted')).toHaveLength(0);
    expect(sent('replayStepFailed')).toHaveLength(0);
  });

  it('leaves a password to the user', async () => {
    const field = painted<HTMLInputElement>('<input type="password" data-testid="save">');

    await start(step({ action: 'input', inputValue: 'hunter2' }));

    expect(field.value).toBe('');
    expect(sent('replayStepFailed')).toEqual([['replayStepFailed', { stepIndex: 0, reason: 'secret-field' }]]);
  });

  it('hands back an action it cannot replay on its own', async () => {
    painted('<button data-testid="save">Paste</button>');

    await start(step({ action: 'paste' }));

    expect(sent('replayStepFailed')).toEqual([['replayStepFailed', { stepIndex: 0, reason: 'unsupported-action' }]]);
  });

  it('hands a typing step back when the guide came without its text, and leaves the field alone', async () => {
    const field = painted<HTMLInputElement>('<input data-testid="save">');
    field.value = 'already here';

    await start(step({ action: 'input', inputRedacted: true }));

    expect(field.value).toBe('already here');
    expect(sent('replayStepFailed')).toEqual([['replayStepFailed', { stepIndex: 0, reason: 'typed-text-missing' }]]);
    expect(sent('guideMeStepCompleted')).toHaveLength(0);
  });

  it('types the text an imported guide did keep', async () => {
    const field = painted<HTMLInputElement>('<input data-testid="save">');

    await start(step({ action: 'input', inputValue: 'ada@example.com' }));

    expect(field.value).toBe('ada@example.com');
    expect(sent('replayStepFailed')).toHaveLength(0);
  });

  it('types the value supplied for this replay instead of the recorded one', async () => {
    const field = painted<HTMLInputElement>('<input data-testid="save">');

    await start(step({ action: 'input', inputValue: 'old@example.com' }), {
      ...initialReplay(),
      inputOverrides: { 'step-1': 'new@example.com' },
    });

    expect(field.value).toBe('new@example.com');
    expect(sent('replayStepFailed')).toHaveLength(0);
  });

  it('fills a step that lost its text once a value is supplied', async () => {
    const field = painted<HTMLInputElement>('<input data-testid="save">');

    await start(step({ action: 'input', inputRedacted: true }), {
      ...initialReplay(),
      inputOverrides: { 'step-1': 'typed here' },
    });

    expect(field.value).toBe('typed here');
    expect(sent('replayStepFailed')).toHaveLength(0);
  });

  it('waits for the user when the supplied value is empty, leaving the field alone', async () => {
    const field = painted<HTMLInputElement>('<input data-testid="save">');
    field.value = 'already here';

    await start(step({ action: 'input', inputValue: 'old@example.com' }), {
      ...initialReplay(),
      inputOverrides: { 'step-1': '' },
    });

    expect(field.value).toBe('already here');
    expect(sent('replayStepFailed')).toEqual([['replayStepFailed', { stepIndex: 0, reason: 'no-value-provided' }]]);
  });

  it('hands back a step whose element is not on the page', async () => {
    await start(step());

    expect(sent('replayStepFailed')).toEqual([['replayStepFailed', { stepIndex: 0, reason: 'locator-miss' }]]);
    expect(sent('guideMeStepCompleted')).toHaveLength(0);
  });

  it('ignores a second start while the same step is still running', async () => {
    await play(step());
    const controller = new ReplayController({ locateTimeoutMs: 400 });
    const first = controller.begin();
    const second = controller.begin();
    const button = painted<HTMLButtonElement>('<button data-testid="save">Save</button>');
    const clicks = vi.fn();
    button.addEventListener('click', clicks);
    await Promise.all([first, second]);

    expect(clicks).toHaveBeenCalledTimes(1);
    expect(sent('guideMeStepCompleted')).toHaveLength(1);
  });

  it('runs the same step again when it is started anew', async () => {
    painted<HTMLButtonElement>('<button data-testid="save">Save</button>');

    const controller = await start(step());
    await controller.begin();

    expect(sent('guideMeStepCompleted')).toHaveLength(2);
  });

  it('stops without reporting when it is told to halt', async () => {
    await play(step());
    const controller = new ReplayController({ locateTimeoutMs: 500 });
    const run = controller.begin();
    controller.halt();
    await run;
    const button = painted<HTMLButtonElement>('<button data-testid="save">Save</button>');

    expect(button.isConnected).toBe(true);
    expect(sent('guideMeStepCompleted')).toHaveLength(0);
    expect(sent('replayStepFailed')).toHaveLength(0);
  });

  it('does nothing while the step is paused or waiting for the user', async () => {
    const button = painted<HTMLButtonElement>('<button data-testid="save">Save</button>');
    const clicks = vi.fn();
    button.addEventListener('click', clicks);

    await start(step(), { ...initialReplay(), status: 'paused' });

    expect(clicks).not.toHaveBeenCalled();
  });

  it('runs a frame step only in a document served from that frame address', async () => {
    const button = painted<HTMLButtonElement>('<button data-testid="save">Save</button>');
    const clicks = vi.fn();
    button.addEventListener('click', clicks);
    const frame = { id: 4, url: `${location.origin}${location.pathname}` };

    await start(step({ url: 'https://top.test/app', frame }));

    expect(clicks).toHaveBeenCalledTimes(1);
    await fakeBrowser.storage.local.clear();
    document.body.innerHTML = '';
    const other = painted<HTMLButtonElement>('<button data-testid="save">Save</button>');
    const missed = vi.fn();
    other.addEventListener('click', missed);

    await start(step({ url: 'https://top.test/app', frame: { id: 4, url: 'https://embed.test/other' } }));

    expect(missed).not.toHaveBeenCalled();
  });

  it('presses the key a key step recorded', async () => {
    const field = painted<HTMLInputElement>('<input data-testid="save">');
    const keys: string[] = [];
    field.addEventListener('keydown', (event) => keys.push((event as KeyboardEvent).key));

    await start(step({ action: 'keydown:Enter', elementMeta: { ...step().elementMeta!, tag: 'input' } }));

    expect(keys).toEqual(['Enter']);
    expect(sent('guideMeStepCompleted')).toHaveLength(1);
  });

  it('reports a step whose assertion does not pass', async () => {
    painted<HTMLButtonElement>('<button data-testid="save">Save</button>');

    await start(step({ assertion: { kind: 'text-equals', value: 'Done' } }));

    expect(sent('replayStepFailed')).toEqual([['replayStepFailed', { stepIndex: 0, reason: 'assertion-failed' }]]);
    expect(sent('guideMeStepCompleted')).toHaveLength(0);
  });

  it('completes a step whose assertion passes', async () => {
    painted<HTMLButtonElement>('<button data-testid="save">Save</button>');

    await start(step({ assertion: { kind: 'text-equals', value: 'Save' } }));

    expect(sent('replayStepFailed')).toHaveLength(0);
    expect(sent('guideMeStepCompleted')).toHaveLength(1);
  });
});
