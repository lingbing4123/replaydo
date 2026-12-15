import { localStorage } from '@/core/env';
import type { GuideMeSession } from './session';
import { SESSION_KEY } from './session';

export async function updateSession(
  change: (session: GuideMeSession) => GuideMeSession,
): Promise<GuideMeSession | null> {
  const data = await localStorage.get([SESSION_KEY]);
  const session = data[SESSION_KEY];
  if (!session?.active) return null;
  const next = change(session);
  await localStorage.set({ [SESSION_KEY]: next });
  return next;
}
