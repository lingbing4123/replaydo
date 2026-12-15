import { advanceSession, getSession, type ReplayState } from '@/core/guideme/session';
import type { PlacedStep } from './guide-me-steps';
import { guideMeTab } from './guide-me-tab';
import { landOnStep } from './land-on-step';
import { kickReplay } from './replay-kick';
import { resolveManual } from './resolve-manual';

export async function moveToStep(
  target: PlacedStep,
  replay: (replay: ReplayState | undefined) => ReplayState | undefined,
): Promise<void> {
  await advanceSession(target.step, target.at, await resolveManual(target.step), replay);
  const session = await getSession();
  const navigated = await landOnStep(await guideMeTab(session?.tabId), target.step);
  if (session) await kickReplay(session, target.step, navigated);
}
