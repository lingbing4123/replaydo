// @vitest-environment jsdom

import type { Settings, SettingsKey, Step } from '@mimik/core/guides/types';
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { setStepSkipRule } = vi.hoisted(() => ({ setStepSkipRule: vi.fn() }));

vi.mock('@mimik/core/guides/service', () => ({
  setStepSkipRule: (...args: unknown[]) => setStepSkipRule(...args),
}));

import { configureCore } from '@mimik/core/env';
import { SkipOnReplayToggle } from '../SkipOnReplayToggle';

function onSurface(client: 'extension' | 'desktop') {
  configureCore({
    client,
    t: (key: string) => key,
    assetUrl: (path: string) => path,
    storage: {
      get: async (_keys: readonly SettingsKey[]) => ({}) as Partial<Settings> as never,
      set: async () => {},
    },
  });
}

function step(overrides: Partial<Step> = {}): Step {
  return {
    id: 's1',
    guideId: 'g1',
    index: 0,
    description: 'Click Reports',
    action: 'click',
    url: 'https://app.test/reports',
    timestamp: 1,
    ...overrides,
  };
}

describe('the skip-on-replay switch on a step', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    onSurface('extension');
  });

  it('has no place on a surface that cannot replay', () => {
    onSurface('desktop');

    const { container } = render(<SkipOnReplayToggle step={step()} />);

    expect(container.textContent).toBe('');
    expect(screen.queryByRole('switch')).toBeNull();
  });

  it('is off by default, even for a step that looks like signing in', () => {
    const login = step({ url: 'https://app.test/login', description: 'Type your password' });
    render(<SkipOnReplayToggle step={login} />);
    const toggle = screen.getByRole('switch', { name: 'editor.skipOnReplay' });

    expect(toggle.getAttribute('aria-checked')).toBe('false');
    expect(setStepSkipRule).not.toHaveBeenCalled();
  });

  it('records a manual rule when turned on', async () => {
    const onChanged = vi.fn();
    render(<SkipOnReplayToggle step={step()} onChanged={onChanged} />);
    const toggle = screen.getByRole('switch', { name: 'editor.skipOnReplay' });

    expect(toggle.getAttribute('aria-checked')).toBe('false');
    fireEvent.click(toggle);

    expect(setStepSkipRule).toHaveBeenCalledWith('s1', { mode: 'manual' });
    await vi.waitFor(() => expect(onChanged).toHaveBeenCalledTimes(1));
  });

  it('clears the rule when a step is let back in', () => {
    render(<SkipOnReplayToggle step={step({ skipRule: { mode: 'manual' } })} />);

    fireEvent.click(screen.getByRole('switch'));

    expect(setStepSkipRule).toHaveBeenCalledWith('s1', undefined);
  });
});
