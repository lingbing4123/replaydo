import { stepRequiresManual } from '@/core/guideme/manual';
import { getScreenshotsForSteps } from '@/core/guides/service';
import type { Step } from '@/core/guides/types';

export async function resolveManual(step: Step): Promise<boolean> {
  if (!step.screenshotId) return stepRequiresManual(step, null);
  const screenshots = await getScreenshotsForSteps([step.screenshotId]);
  return stepRequiresManual(step, screenshots.get(step.id));
}
