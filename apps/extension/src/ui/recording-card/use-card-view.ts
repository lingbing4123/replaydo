import type { CardShortcuts, CardView } from '@mimik/core/capture/card-view';
import { useEffect, useState } from 'react';
import { browser } from '#imports';
import type { AiFailureUpdate } from '@/core/capture/ai/errors';
import { actionSteps, stepNumbers } from '@/core/guides/blocks';
import { getGuide } from '@/core/guides/service';
import { connectToBackground } from '@/lib/port/connect-to-background';
import { CARD_PORT_NAME } from '@/lib/port/constants';
import type { PanelCardUpdate, PanelStateUpdate, PanelVoiceUpdate } from '@/lib/port/types';

const IDLE: PanelCardUpdate = {
  type: 'CARD_UPDATE',
  step: null,
  busy: false,
  progress: { percent: 0, ms: 0 },
  print: { src: null, aim: null },
};

interface ReferenceStep {
  id: string;
  number: number;
  description: string;
  src: string | null;
}

export function useCardView(): CardView | null {
  const [update, setUpdate] = useState<PanelStateUpdate | null>(null);
  const [voice, setVoice] = useState<PanelVoiceUpdate | null>(null);
  const [aiFailure, setAiFailure] = useState<AiFailureUpdate | null>(null);
  const [card, setCard] = useState<PanelCardUpdate>(IDLE);
  const [shortcuts, setShortcuts] = useState<CardShortcuts>({ record: null, capture: null });
  const [referenceSteps, setReferenceSteps] = useState<ReferenceStep[]>([]);
  const referenceGuideId = update?.referenceGuideId ?? null;

  useEffect(
    () =>
      connectToBackground(
        {
          onConnect: () => undefined,
          onDisconnect: () => undefined,
          onStateUpdate: setUpdate,
          onVoiceUpdate: setVoice,
          onAiUpdate: setAiFailure,
          onCardUpdate: setCard,
        },
        CARD_PORT_NAME,
      ),
    [],
  );

  useEffect(() => {
    void browser.commands.getAll().then((commands) => {
      const key = (name: string) => commands.find((command) => command.name === name)?.shortcut || null;
      setShortcuts({ record: key('toggle-recording'), capture: key('capture-now') });
    });
  }, []);

  useEffect(() => {
    if (!referenceGuideId) {
      setReferenceSteps([]);
      return;
    }
    let cancelled = false;
    const urls: string[] = [];
    getGuide(referenceGuideId)
      .then((result) => {
        if (cancelled || !result) return;
        const numbers = stepNumbers(result.steps);
        setReferenceSteps(
          actionSteps(result.steps).map((step) => {
            const shot = result.screenshots.get(step.id);
            const src = shot ? URL.createObjectURL(shot.blob) : null;
            if (src) urls.push(src);
            return {
              id: step.id,
              number: numbers.get(step.id) ?? 0,
              description: step.description,
              src,
            };
          }),
        );
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
      for (const url of urls) URL.revokeObjectURL(url);
    };
  }, [referenceGuideId]);

  if (!update) return null;
  const referenceIndex = card.step?.number ?? 0;
  const currentReference = referenceSteps[referenceIndex];
  return {
    state: update.state,
    pauseReason: update.pauseReason ?? null,
    step: card.step,
    referenceStep: currentReference
      ? { number: currentReference.number, title: currentReference.description, src: currentReference.src }
      : null,
    busy: card.busy,
    progress: card.progress,
    print: card.print,
    starting: false,
    shortcuts,
    aiFailure,
    narration:
      voice?.phase === 'recording' || voice?.phase === 'error'
        ? { level: 0, speaking: false, reason: voice.reason }
        : null,
  };
}
