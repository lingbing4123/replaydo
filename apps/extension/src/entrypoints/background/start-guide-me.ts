import { initialReplay } from '@/core/guideme/initial-replay';
import { getSession, startSession } from '@/core/guideme/session';
import type { StartGuideMeData, StartGuideMeResponse } from '@/lib/messaging';
import { guideMeSteps } from './guide-me-steps';
import { guideMeTab } from './guide-me-tab';
import { landOnStep } from './land-on-step';
import { kickReplay } from './replay-kick';
import { resolveManual } from './resolve-manual';

export async function startGuideMe(data: StartGuideMeData): Promise<StartGuideMeResponse> {
  const { all: steps, effective } = await guideMeSteps(data.guideId);
  if (steps.length === 0) return { started: false, error: 'No steps' };
  if (!steps.some((step) => step.elementMeta)) return { started: false, error: 'Guide lacks element metadata' };

  const first = effective.find((entry) => entry.step.elementMeta !== undefined);
  if (!first) return { started: false, error: 'Every step is skipped' };

  const tab = await guideMeTab(undefined);
  const auto = data.mode === 'auto';
  await startSession(data.guideId, steps.length, first.step, await resolveManual(first.step), {
    activeStepIndex: first.at,
    ...(tab?.id !== undefined ? { tabId: tab.id } : {}),
    ...(auto
      ? {
          replay: {
            ...initialReplay(),
            ...(data.overrides ? { inputOverrides: data.overrides } : {}),
          },
        }
      : {}),
  });

  const navigated = await landOnStep(tab, first.step);
  const session = await getSession();
  if (auto && session) await kickReplay(session, first.step, navigated);
  return { started: true };
}
