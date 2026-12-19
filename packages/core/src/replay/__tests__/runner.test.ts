// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { isReplayedClick } from '@/core/capture/events/click-intercept';
import type { ActionFailed } from '../action-failed';
import type { Locator } from '../locator';
import { LocatorMiss } from '../locator-miss';
import { ReplayRunner } from '../runner';

const SIZE = { x: 0, y: 0, width: 100, height: 40, top: 0, left: 0, right: 100, bottom: 40 };

function painted<T extends HTMLElement>(el: T): T {
  Object.defineProperty(el, 'getBoundingClientRect', { configurable: true, value: () => SIZE });
  document.body.append(el);
  return el;
}

function control(field: HTMLInputElement, state: { value: string }): void {
  const descriptor = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!;
  let tracked = field.value;
  Object.defineProperty(field, 'value', {
    configurable: true,
    get: descriptor.get,
    set(next: string) {
      descriptor.set!.call(field, next);
      tracked = next;
    },
  });
  field.addEventListener('input', () => {
    if (field.value === tracked) descriptor.set!.call(field, state.value);
    else state.value = field.value;
  });
}

const save: Locator = { strategy: 'data-testid', selector: '[data-testid="save"]', label: 'save' };
const email: Locator = { strategy: 'css', selector: '[name="email"]', label: 'email' };

async function failure(run: Promise<unknown>): Promise<ActionFailed> {
  return (await run.catch((err: unknown) => err)) as ActionFailed;
}

beforeEach(() => {
  document.body.innerHTML = '';
});

afterEach(() => {
  vi.useRealTimers();
});

describe('ReplayRunner click', () => {
  it('clicks the element and marks the event as replayed', async () => {
    const button = painted(document.createElement('button'));
    button.setAttribute('data-testid', 'save');
    const clicks: Event[] = [];
    button.addEventListener('click', (event) => clicks.push(event));

    expect(await new ReplayRunner().run('click', [save])).toBe('done');

    expect(clicks).toHaveLength(1);
    expect(isReplayedClick(clicks[0]!)).toBe(true);
  });

  it('refuses a disabled control', async () => {
    const button = painted(document.createElement('button'));
    button.setAttribute('data-testid', 'save');
    button.disabled = true;

    expect((await failure(new ReplayRunner().run('click', [save]))).reason).toBe('disabled');
  });

  it('leaves the element alone while a gate holds the step', async () => {
    const button = painted(document.createElement('button'));
    button.setAttribute('data-testid', 'save');
    const clicks = vi.fn();
    button.addEventListener('click', clicks);

    expect(await new ReplayRunner({ gate: () => false }).run('click', [save])).toBe('held');

    expect(clicks).not.toHaveBeenCalled();
  });
});

describe('ReplayRunner fill', () => {
  it('fills a controlled input through the native setter so the framework accepts the change', async () => {
    const field = painted(document.createElement('input'));
    field.setAttribute('name', 'email');
    const state = { value: '' };
    control(field, state);

    expect(await new ReplayRunner().run('fill', [email], null, 'ada@example.com')).toBe('done');

    expect(field.value).toBe('ada@example.com');
    expect(state.value).toBe('ada@example.com');
  });

  it('is reverted by the same framework when the value goes through the instance setter', async () => {
    const field = painted(document.createElement('input'));
    field.setAttribute('name', 'email');
    const state = { value: '' };
    control(field, state);

    field.value = 'ada@example.com';
    field.dispatchEvent(new Event('input', { bubbles: true }));

    expect(field.value).toBe('');
    expect(state.value).toBe('');
  });

  it('fills a textarea, a contenteditable host and a select', async () => {
    const area = painted(document.createElement('textarea'));
    area.id = 'notes';
    const host = painted(document.createElement('div'));
    host.setAttribute('contenteditable', 'true');
    host.id = 'editor';
    const select = painted(document.createElement('select'));
    select.id = 'color';
    select.innerHTML = '<option value="red">Red</option><option value="blue">Blue</option>';
    const runner = new ReplayRunner();
    const byId = (id: string): Locator => ({ strategy: 'id', selector: `#${id}`, label: id });

    await runner.run('fill', [byId('notes')], null, 'first line');
    await runner.run('fill', [byId('editor')], null, 'hello');
    await runner.run('fill', [byId('color')], null, 'blue');

    expect(area.value).toBe('first line');
    expect(host.textContent).toBe('hello');
    expect(select.value).toBe('blue');
  });

  it('never fills a password or a one-time code', async () => {
    const password = painted(document.createElement('input'));
    password.type = 'password';
    const otp = painted(document.createElement('input'));
    otp.setAttribute('autocomplete', 'one-time-code');
    const runner = new ReplayRunner();
    const byId = (id: string): Locator => ({ strategy: 'id', selector: `#${id}`, label: id });
    password.id = 'password';
    otp.id = 'otp';

    expect((await failure(runner.run('fill', [byId('password')], null, 'hunter2'))).reason).toBe('secret-field');
    expect((await failure(runner.run('fill', [byId('otp')], null, '123456'))).reason).toBe('secret-field');

    expect(password.value).toBe('');
    expect(otp.value).toBe('');
  });

  it('reports an element that cannot take text', async () => {
    const div = painted(document.createElement('div'));
    div.setAttribute('name', 'email');

    expect((await failure(new ReplayRunner().run('fill', [email], null, 'x'))).reason).toBe('not-a-field');
  });
});

describe('ReplayRunner key, navigation and scroll', () => {
  it('presses a combo with its modifiers on the element', async () => {
    const button = painted(document.createElement('button'));
    button.setAttribute('data-testid', 'save');
    const keys: KeyboardEvent[] = [];
    for (const type of ['keydown', 'keypress', 'keyup'])
      button.addEventListener(type, (e) => keys.push(e as KeyboardEvent));

    await new ReplayRunner().run('key', [save], null, 'Ctrl+Shift+P');

    expect(keys.map((event) => event.type)).toEqual(['keydown', 'keypress', 'keyup']);
    expect(keys[0]).toMatchObject({
      key: 'P',
      code: 'KeyP',
      ctrlKey: true,
      shiftKey: true,
      altKey: false,
      metaKey: false,
    });
  });

  it('reads the short form a Mac records and lowercases a plain letter', async () => {
    const button = painted(document.createElement('button'));
    button.setAttribute('data-testid', 'save');
    const keys: KeyboardEvent[] = [];
    button.addEventListener('keydown', (e) => keys.push(e as KeyboardEvent));
    const runner = new ReplayRunner();

    await runner.run('key', [save], null, '⌘K');
    await runner.run('key', [save], null, 'Enter');

    expect(keys[0]).toMatchObject({ key: 'k', code: 'KeyK', metaKey: true });
    expect(keys[1]).toMatchObject({ key: 'Enter', code: 'Enter' });
  });

  it('navigates to the recorded address for a navigation step', async () => {
    const assign = vi.spyOn(location, 'assign').mockImplementation(() => {});

    expect(await new ReplayRunner().run('nav', [], null, 'https://app.test/reports')).toBe('done');

    expect(assign).toHaveBeenCalledWith('https://app.test/reports');
  });

  it('brings the element into view before it acts', async () => {
    const button = painted(document.createElement('button'));
    button.setAttribute('data-testid', 'save');
    const scroll = vi.spyOn(button, 'scrollIntoView').mockImplementation(() => {});

    expect(await new ReplayRunner().run('scroll', [save])).toBe('done');

    expect(scroll).toHaveBeenCalledWith({ block: 'center' });
  });
});

describe('ReplayRunner assertions', () => {
  it('passes when the element matches the assertion', async () => {
    const button = painted(document.createElement('button'));
    button.setAttribute('data-testid', 'save');
    button.textContent = 'Saved';

    expect(
      await new ReplayRunner().run('click', [save], null, undefined, { kind: 'text-contains', value: 'Sav' }),
    ).toBe('done');
  });

  it('fails with assertion-failed when the element does not match', async () => {
    const button = painted(document.createElement('button'));
    button.setAttribute('data-testid', 'save');
    button.textContent = 'Save';

    expect(
      (await failure(new ReplayRunner().run('click', [save], null, undefined, { kind: 'text-equals', value: 'Done' })))
        .reason,
    ).toBe('assertion-failed');
  });

  it('checks the value typed into a field', async () => {
    const field = painted(document.createElement('input'));
    field.setAttribute('name', 'email');

    expect(
      await new ReplayRunner().run('fill', [email], null, 'ada@example.com', {
        kind: 'value-equals',
        value: 'ada@example.com',
      }),
    ).toBe('done');
    expect(
      (
        await failure(
          new ReplayRunner().run('fill', [email], null, 'ada@example.com', {
            kind: 'value-equals',
            value: 'other@example.com',
          }),
        )
      ).reason,
    ).toBe('assertion-failed');
  });
});

describe('ReplayRunner pacing and cancellation', () => {
  it('waits for the step delay before it acts', async () => {
    vi.useFakeTimers();
    const button = painted(document.createElement('button'));
    button.setAttribute('data-testid', 'save');
    const clicks = vi.fn();
    button.addEventListener('click', clicks);

    const run = new ReplayRunner({ stepDelayMs: 1000 }).run('click', [save]);
    await vi.advanceTimersByTimeAsync(900);

    expect(clicks).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(1500);

    expect(await run).toBe('done');
    expect(clicks).toHaveBeenCalledTimes(1);
  });

  it('stops without acting when the signal aborts during the delay', async () => {
    vi.useFakeTimers();
    const button = painted(document.createElement('button'));
    button.setAttribute('data-testid', 'save');
    const clicks = vi.fn();
    button.addEventListener('click', clicks);
    const abort = new AbortController();

    const run = new ReplayRunner({ stepDelayMs: 1000, signal: abort.signal })
      .run('click', [save])
      .catch((err: unknown) => err);
    abort.abort();
    await vi.advanceTimersByTimeAsync(2000);

    expect(((await run) as Error).name).toBe('AbortError');
    expect(clicks).not.toHaveBeenCalled();
  });

  it('gives up on an element that never becomes visible', async () => {
    vi.useFakeTimers();
    const hidden = document.createElement('button');
    hidden.setAttribute('data-testid', 'save');
    document.body.append(hidden);

    const run = failure(new ReplayRunner().run('click', [save], hidden));
    await vi.advanceTimersByTimeAsync(4000);

    expect((await run).reason).toBe('not-visible');
  });

  it('treats an element that is there but hidden as a locator miss', async () => {
    vi.useFakeTimers();
    const hidden = document.createElement('button');
    hidden.setAttribute('data-testid', 'save');
    document.body.append(hidden);

    const outcome = new ReplayRunner({ locateTimeoutMs: 200 }).run('click', [save]).catch((err: unknown) => err);
    await vi.advanceTimersByTimeAsync(400);

    const miss = (await outcome) as LocatorMiss;

    expect(miss).toBeInstanceOf(LocatorMiss);
    expect(miss.attempts[0]?.outcome).toBe('hidden');
  });

  it('surfaces a locator miss with every candidate it tried', async () => {
    const miss = (await new ReplayRunner({ locateTimeoutMs: 20 }).run('click', [save]).catch((err: unknown) => err)) as
      | LocatorMiss
      | ActionFailed;

    expect(miss).toBeInstanceOf(LocatorMiss);
    expect((miss as LocatorMiss).attempts.map((attempt) => attempt.strategy)).toEqual(['data-testid']);
  });
});
