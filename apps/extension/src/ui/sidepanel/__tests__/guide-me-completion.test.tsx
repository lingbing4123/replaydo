// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Step } from '@/core/guides/types';

vi.mock('@/core/guides/service', () => ({ getStepsForGuide: vi.fn() }));
vi.mock('@/core/guideme/session', () => ({ getSession: vi.fn() }));

import { getSession } from '@/core/guideme/session';
import { getStepsForGuide } from '@/core/guides/service';
import { GuideMeCompletion } from '../GuideMeCompletion';

const steps: Step[] = [
  {
    id: 's1',
    guideId: 'g1',
    index: 0,
    description: 'Click Save',
    action: 'click',
    url: 'https://app.test',
    timestamp: 0,
  },
  {
    id: 's2',
    guideId: 'g1',
    index: 1,
    description: 'Type name',
    action: 'input',
    url: 'https://app.test',
    timestamp: 1,
  },
];

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(getStepsForGuide).mockResolvedValue(steps);
});

describe('GuideMeCompletion replay report', () => {
  it('lists failed steps with their reason and screenshot', async () => {
    vi.mocked(getSession).mockResolvedValue({
      guideId: 'g1',
      activeStepIndex: 2,
      totalSteps: 2,
      active: false,
      replay: {
        status: 'manual',
        singleStep: false,
        breakpoints: [],
        released: null,
        failures: [{ stepIndex: 1, reason: 'locator-miss', screenshot: 'data:image/jpeg;base64,abc' }],
      },
    });

    render(<GuideMeCompletion guideId="g1" onDone={vi.fn()} onRunAgain={vi.fn()} />);

    expect(await screen.findByText('guidemeCompletion.reportSummary[1,1]')).toBeTruthy();
    expect(screen.getByText('replay.reasonLocatorMiss')).toBeTruthy();
    expect(screen.getByAltText('guidemeCompletion.reportScreenshot')).toBeTruthy();
  });

  it('says every step replayed when there were no failures', async () => {
    vi.mocked(getSession).mockResolvedValue({
      guideId: 'g1',
      activeStepIndex: 2,
      totalSteps: 2,
      active: false,
      replay: { status: 'running', singleStep: false, breakpoints: [], released: null, failures: [] },
    });

    render(<GuideMeCompletion guideId="g1" onDone={vi.fn()} onRunAgain={vi.fn()} />);

    expect(await screen.findByText('guidemeCompletion.reportAllSucceeded')).toBeTruthy();
  });
});
