import { browser } from '#imports';

export function sendMessageToFrame(tabId: number, frameId: number, msg: Record<string, unknown>): Promise<unknown> {
  return browser.tabs.sendMessage(tabId, msg, { frameId });
}
