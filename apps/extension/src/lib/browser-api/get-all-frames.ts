import { type Browser, browser } from '#imports';

export async function getAllFrames(tabId: number): Promise<Browser.webNavigation.GetAllFrameResultDetails[]> {
  return (await browser.webNavigation.getAllFrames({ tabId })) ?? [];
}
