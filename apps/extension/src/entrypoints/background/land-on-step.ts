import type { Browser } from '#imports';
import type { Step } from '@/core/guides/types';
import { updateTab } from '@/lib/browser-api/update-tab';

export async function landOnStep(tab: Browser.tabs.Tab | undefined, step: Step): Promise<boolean> {
  const target = step.url;
  if (!tab?.id || !target) return false;
  const current = tab.url || tab.pendingUrl || '';
  if (target === current) return false;
  await updateTab(tab.id, { url: target });
  return true;
}
