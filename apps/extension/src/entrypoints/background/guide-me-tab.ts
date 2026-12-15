import type { Browser } from '#imports';
import { getActiveTab } from '@/lib/browser-api/get-active-tab';
import { getTab } from '@/lib/browser-api/get-tab';

export async function guideMeTab(tabId: number | undefined): Promise<Browser.tabs.Tab | undefined> {
  if (tabId !== undefined) {
    const pinned = await getTab(tabId).catch(() => undefined);
    if (pinned) return pinned;
  }
  return getActiveTab();
}
