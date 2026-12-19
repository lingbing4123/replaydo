import '@/lib/core-env';
import '@/lib/ui-env';
import { isLive } from '@mimik/core/capture/is-live';
import { logger } from '@mimik/core/logger';
import { browser, defineBackground } from '#imports';
import { isRecordableUrl } from '@/capture/recordable-tabs';
import { generateDescriptionOnDemand } from '@/core/capture/ai/guide-description';
import { mergeRecording } from '@/core/capture/ai/merge-recording';
import { rewriteSelection } from '@/core/capture/ai/rewrite';
import { validateApiKey } from '@/core/capture/ai/validate';
import { CaptureState } from '@/core/capture/machine';
import { cancelSession, getSession } from '@/core/guideme/session';
import {
  createGuide,
  deleteStep,
  markReplayUnconfirmed,
  permanentlyDeleteGuide,
  softDeleteGuide,
} from '@/core/guides/service';
import { isReplayFailureReason } from '@/core/replay/is-replay-failure-reason';
import { getActiveTab } from '@/lib/browser-api/get-active-tab';
import { localStorage } from '@/lib/browser-api/local-storage';
import { openSidebar } from '@/lib/browser-api/open-sidebar';
import { queryTabs } from '@/lib/browser-api/query-tabs';
import { requestHostPermissions } from '@/lib/browser-api/request-host-permissions';
import { sendMessageToTab } from '@/lib/browser-api/send-message-to-tab';
import { setSidePanelBehavior } from '@/lib/browser-api/set-side-panel-behavior';
import { toggleSidebar } from '@/lib/browser-api/toggle-sidebar';
import { recordInstall } from '@/lib/letter-notice/record-install';
import { onMessage, sendMessage } from '@/lib/messaging';
import { openGuideInFullview } from '@/lib/open-guide-in-fullview';
import { broadcastStateToPanel } from '@/lib/port/broadcast-state-to-panel';
import { CARD_PORT_NAME, PORT_NAME } from '@/lib/port/constants';
import { postTo } from '@/lib/port/post-to';
import { setupPortListener } from '@/lib/port/setup-port-listener';
import { TabMessage } from '@/lib/tab-messages';
import { recordUpdate } from '@/lib/update-notice/record-update';
import { getActor, getStateUpdate, initActor, initActorFallback, waitUntilReady } from './actor';
import { advanceGuideMe } from './advance-guide-me';
import { showStepBadge } from './badge';
import { cardFeed } from './card-feed';
import { syncCardPopup } from './card-popup';
import { failReplayStep } from './fail-replay-step';
import { goToGuideMeStep } from './go-to-guide-me-step';
import { generateGuideMetaOnStop } from './guide-meta';
import { registerNavigationListeners } from './navigation';
import { pauseCapture, resumeFromPause, whenPauseSettled } from './pause';
import { replayControl } from './replay-control';
import { registerShortcuts } from './shortcuts';
import { startGuideMe } from './start-guide-me';
import { stepFrame } from './step-frame';
import { handleCaptureStep, handleFinalizeInputStep, handleUpdateInputStep } from './step-pipeline';
import {
  broadcastAttachCapture,
  broadcastClearBlur,
  broadcastDetachCapture,
  broadcastDetachCaptureAndFlush,
  injectContentScript,
  isInjectableTab,
  showNotificationOnTab,
} from './tab-manager';
import {
  abortVoiceNarration,
  canStartNarrationNow,
  getVoiceUpdate,
  registerVoiceListeners,
  startVoiceNarration,
  stopVoiceNarration,
  turnOffNarration,
  whenNarrationSettled,
} from './voice';

async function startNarrationIfPossible(): Promise<boolean> {
  await waitUntilReady();
  const actor = getActor();
  if (!canStartNarrationNow(String(actor.getSnapshot().value), getVoiceUpdate().phase)) return false;
  const activeTab = await getActiveTab();
  await startVoiceNarration(activeTab?.id);
  return getVoiceUpdate().phase === 'recording';
}

async function startRecording(data: {
  url: string;
  insertTargetGuideId?: string;
  insertAtIndex?: number;
  referenceGuideId?: string;
}) {
  await waitUntilReady();
  const actor = getActor();
  actor.send({
    type: 'START_RECORDING',
    url: data.url,
    insertTargetGuideId: data.insertTargetGuideId,
    insertAtIndex: data.insertAtIndex,
    referenceGuideId: data.referenceGuideId,
  });
  const guideId = actor.getSnapshot().context.currentGuideId!;

  await createGuide(guideId, data.insertTargetGuideId !== undefined);

  const activeTab = await getActiveTab();
  if (activeTab?.id && isInjectableTab(activeTab)) await injectContentScript(activeTab.id);
  if (activeTab?.id) await showNotificationOnTab(activeTab.id);

  await startVoiceNarration(activeTab?.id);

  await broadcastAttachCapture(guideId);
  return { guideId };
}

async function stopRecording() {
  await waitUntilReady();
  await whenPauseSettled();
  const actor = getActor();
  const { currentGuideId: guideId, insertTargetGuideId, insertAtIndex } = actor.getSnapshot().context;
  await broadcastDetachCaptureAndFlush();
  await broadcastClearBlur();
  actor.send({ type: 'STOP_RECORDING' });

  const narrationStopped = guideId ? stopVoiceNarration(guideId) : Promise.resolve();

  if (guideId && insertTargetGuideId !== null && insertAtIndex !== null) {
    await narrationStopped;
    await mergeRecording(guideId, { insertTargetGuideId, insertAtIndex }, whenNarrationSettled);
    return { success: true, guideId: insertTargetGuideId, inserted: true };
  }

  if (guideId) {
    narrationStopped.then(() => generateGuideMetaOnStop(guideId)).catch(() => {});
  }

  return { success: true, guideId: guideId ?? undefined, inserted: false };
}

export default defineBackground(() => {
  logger.info('Background service worker started');

  browser.runtime.onInstalled.addListener(async (details) => {
    await recordUpdate(details.reason);
    await recordInstall(details.reason);
    if (details.reason !== 'install') return;
    if (import.meta.env.BROWSER === 'firefox') {
      try {
        await browser.permissions.remove({ origins: ['<all_urls>'] });
      } catch (err) {
        logger.warn('Failed to clear stale host permission on install', err);
      }
    }
    browser.tabs.create({ url: browser.runtime.getURL('/onboarding.html') });
  });

  let cardMode = false;
  const setCardMode = (on: boolean) => {
    cardMode = on;
    setSidePanelBehavior(!on);
  };
  void localStorage.get(['recordingCard']).then(({ recordingCard }) => setCardMode(recordingCard === true));
  const syncAllCardPopups = () =>
    void queryTabs({}).then((tabs) => tabs.forEach((tab) => void syncCardPopup(tab).catch(() => undefined)));
  syncAllCardPopups();
  browser.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local' || !('recordingCard' in changes)) return;
    setCardMode(changes.recordingCard?.newValue === true);
    syncAllCardPopups();
  });
  browser.tabs.onCreated.addListener((tab) => void syncCardPopup(tab).catch(() => undefined));
  browser.tabs.onUpdated.addListener((_tabId, change, tab) => {
    if (change.url) void syncCardPopup(tab).catch(() => undefined);
  });
  (browser.action ?? browser.browserAction).onClicked.addListener((tab) => {
    if (import.meta.env.BROWSER === 'firefox' && !cardMode) {
      toggleSidebar();
      return;
    }
    const url = tab.url || tab.pendingUrl || '';
    if (tab.id && url.startsWith(browser.runtime.getURL('/'))) {
      void sendMessage('toggleCardInPage', tab.id).catch(() => undefined);
      return;
    }
    if (!tab.id || !isRecordableUrl(url)) {
      void syncCardPopup(tab)
        .then(() => (browser.action ?? browser.browserAction).openPopup())
        .catch(() => undefined);
      return;
    }
    const permitted = requestHostPermissions();
    const tabId = tab.id;
    void permitted
      .then(() => injectContentScript(tabId))
      .then(() => sendMessageToTab(tabId, { type: TabMessage.TOGGLE_CARD }))
      .catch(() => openSidebar());
  });
  initActor().catch(initActorFallback);
  cancelSession();
  registerNavigationListeners();
  registerVoiceListeners(startNarrationIfPossible);

  setupPortListener((port) => {
    logger.debug('Panel connected via port');
    waitUntilReady().then(() => {
      try {
        port.postMessage(getStateUpdate());
        port.postMessage(getVoiceUpdate());
      } catch {}
      const { state, currentGuideId } = getStateUpdate();
      if (port.name !== CARD_PORT_NAME || !isLive(state) || !currentGuideId) return;
      cardFeed
        .hydrate(currentGuideId)
        .catch(() => undefined)
        .then(() => postTo(port, cardFeed.attach()));
    });

    if (port.name !== PORT_NAME) return;
    port.onDisconnect.addListener(() => {
      getSession().then((session) => {
        if (session?.active) {
          cancelSession();
          logger.debug('Guide Me cancelled: sidepanel closed');
        }
      });
    });
  });

  waitUntilReady().then(() => {
    getActor().subscribe(() => {
      const update = getStateUpdate();
      broadcastStateToPanel(update);
      showStepBadge(update);
      if (!isLive(update.state)) cardFeed.reset();
    });
  });

  const resume = () => resumeFromPause(startNarrationIfPossible);

  registerShortcuts({
    record: async () => {
      if (!cardMode) openSidebar();
      const permitted = requestHostPermissions();
      await waitUntilReady();
      if (isLive(getStateUpdate().state)) {
        const { guideId } = await stopRecording();
        if (guideId) await openGuideInFullview(guideId);
        return;
      }
      if (!(await permitted)) return;
      const tab = await getActiveTab();
      const url = tab?.url || tab?.pendingUrl || '';
      if (isRecordableUrl(url)) await startRecording({ url });
    },
    pause: async () => {
      await waitUntilReady();
      const { state } = getStateUpdate();
      if (state === CaptureState.RECORDING) await pauseCapture('manual');
      else if (state === CaptureState.PAUSED) await resume();
    },
    capture: async () => {
      await waitUntilReady();
      if (getStateUpdate().state !== CaptureState.RECORDING) return;
      const tab = await getActiveTab();
      if (tab?.id && isInjectableTab(tab)) await sendMessageToTab(tab.id, { type: TabMessage.CAPTURE_NOW });
    },
  });

  onMessage('getState', async () => {
    await waitUntilReady();
    return getStateUpdate();
  });

  onMessage('startRecording', ({ data }) => startRecording(data));

  onMessage('stopRecording', async ({ data }) => {
    const stopped = await stopRecording();
    if (data?.openGuide && stopped.guideId) await openGuideInFullview(stopped.guideId);
    return stopped;
  });

  onMessage('discardRecording', async () => {
    await waitUntilReady();
    await whenPauseSettled();
    const actor = getActor();
    const { currentGuideId: guideId, insertTargetGuideId } = actor.getSnapshot().context;
    await broadcastDetachCapture();
    await broadcastClearBlur();
    actor.send({ type: 'STOP_RECORDING' });
    await abortVoiceNarration();
    if (!guideId) return { discarded: false };
    if (insertTargetGuideId !== null) await permanentlyDeleteGuide(guideId);
    else await softDeleteGuide(guideId);
    return { discarded: true };
  });

  onMessage('startNarration', async () => ({ started: await startNarrationIfPossible() }));

  onMessage('stopNarration', async () => {
    await waitUntilReady();
    await turnOffNarration(getActor().getSnapshot().context.currentGuideId);
    return { stopped: true };
  });

  onMessage('enterBlurMode', async () => {
    await waitUntilReady();
    const activeTab = await getActiveTab();
    if (!activeTab?.id || !isInjectableTab(activeTab)) return { entered: false };
    if (!(await pauseCapture('blur'))) return { entered: false };

    try {
      await sendMessageToTab(activeTab.id, { type: TabMessage.START_BLUR });
    } catch (err) {
      logger.warn('enterBlurMode: the tab could not open the overlay', err);
      await resume();
      return { entered: false };
    }
    return { entered: true };
  });

  onMessage('exitBlurMode', async () => {
    await waitUntilReady();
    return { exited: await resume() };
  });

  onMessage('pauseCapture', async () => {
    await waitUntilReady();
    return { paused: await pauseCapture('manual') };
  });

  onMessage('resumeCapture', async () => {
    await waitUntilReady();
    return { resumed: await resume() };
  });

  onMessage('generateGuideDescription', ({ data }) => generateDescriptionOnDemand(data.guideId));

  onMessage('validateApiKey', ({ data }) =>
    validateApiKey(data.provider, data.apiKey, data.baseUrl, data.model, data.headers),
  );

  onMessage('listVoices', async ({ data }) => {
    const { fetchVoices } = await import('@/core/export/voiceover/client');
    return { voices: await fetchVoices(data.provider, data.apiKey).catch(() => []) };
  });

  onMessage('rewriteSelection', ({ data }) => rewriteSelection(data.text, data.instruction));

  onMessage('captureStep', async ({ data, sender }) => {
    await waitUntilReady();
    return handleCaptureStep(data, sender.tab?.id, sender.tab?.url, stepFrame(sender));
  });

  onMessage('removeStep', async ({ data }) => {
    await waitUntilReady();
    const { currentGuideId } = getStateUpdate();
    if (!currentGuideId) return;
    await deleteStep(currentGuideId, data);
    getActor().send({ type: 'STEP_REMOVED' });
    cardFeed.remove(data);
  });

  onMessage('markReplayUnconfirmed', async ({ data }) => {
    await waitUntilReady();
    if (!isLive(getActor().getSnapshot().value)) return;
    await markReplayUnconfirmed(data);
  });

  onMessage('updateInputStep', async ({ data }) => {
    await waitUntilReady();
    await handleUpdateInputStep(data.stepId, data.description, data.inputValue);
    return { updated: true };
  });

  onMessage('finalizeInputStep', async ({ data, sender }) => {
    await waitUntilReady();
    await handleFinalizeInputStep(data.stepId, data.elementMeta, data.domContext, data.typed, sender.tab?.id);
    return { updated: true };
  });

  onMessage('startGuideMe', ({ data }) => startGuideMe(data));

  onMessage('guideMeStepCompleted', ({ data }) => advanceGuideMe(data.stepIndex));

  onMessage('guideMeCancel', async () => {
    await cancelSession();
    return { cancelled: true };
  });

  onMessage('guideMeGoTo', ({ data }) => goToGuideMeStep(data.stepIndex));

  onMessage('startReplay', ({ data }) => replayControl.start(data));

  onMessage('pauseReplay', () => replayControl.pause());

  onMessage('resumeReplay', () => replayControl.resume());

  onMessage('stopReplay', () => replayControl.stop());

  onMessage('stepReplay', () => replayControl.step());

  onMessage('replayBreakpoint', ({ data }) => replayControl.breakpoint(data.stepIndex, data.on));

  onMessage('replayStepFailed', ({ data }) =>
    isReplayFailureReason(data.reason) ? failReplayStep(data.stepIndex, data.reason) : undefined,
  );

  onMessage('replaySync', ({ sender }) => replayControl.sync(sender));
});
