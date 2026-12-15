import { logger } from '@mimik/core/logger';
import { sendMessageToFrame } from '@/lib/browser-api/send-message-to-frame';
import { TabMessage, type TabMessageType } from '@/lib/tab-messages';

export async function startReplayFrame(
  tabId: number,
  frameId: number,
  type: TabMessageType = TabMessage.START_REPLAY,
): Promise<void> {
  try {
    await sendMessageToFrame(tabId, frameId, { type });
  } catch (err) {
    logger.debug('Replay frame was not ready', tabId, frameId, type, err);
  }
}
