import type { StepFrame } from '@/core/guides/types';

interface FrameSender {
  frameId?: number;
  url?: string;
  documentUrl?: string;
}

export function stepFrame(sender: FrameSender): StepFrame | undefined {
  const { frameId } = sender;
  if (frameId === undefined || frameId === 0) return undefined;
  let url: URL;
  try {
    url = new URL(sender.documentUrl ?? sender.url ?? '');
  } catch {
    return undefined;
  }
  if (!['http:', 'https:'].includes(url.protocol)) return undefined;
  return { id: frameId, url: url.origin + url.pathname };
}
