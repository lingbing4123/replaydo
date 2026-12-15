import { isSamePage } from '@/core/guideme/same-page';
import { getAllFrames } from '@/lib/browser-api/get-all-frames';

export async function resolveReplayFrame(tabId: number, url: string): Promise<number | null> {
  const frames = await getAllFrames(tabId).catch(() => []);
  return frames.find((frame) => isSamePage(frame.url, url))?.frameId ?? null;
}
