import { extractDomain } from '@mimik/core/guides/domain';
import { FaviconImg, ScreenshotView } from '@mimik/ui';
import { ArrowLeft, Check, ChevronLeft, ChevronRight, TriangleAlert } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { browser, i18n } from '#imports';
import { effectiveSteps } from '@/core/guideme/effective-steps';
import { stepRequiresManual } from '@/core/guideme/manual';
import { replayHolds } from '@/core/guideme/replay-holds';
import type { GuideMeSession } from '@/core/guideme/session';
import { BLOCKED_KEY, SESSION_KEY } from '@/core/guideme/session';
import { actionSteps, stepNumbers } from '@/core/guides/blocks';
import { getGuide } from '@/core/guides/service';
import type { Guide, Screenshot, Step } from '@/core/guides/types';
import { readStepDelayMs } from '@/core/replay/read-step-delay';
import { STEP_DELAY } from '@/core/replay/step-delay';
import { localStorage } from '@/lib/browser-api/local-storage';
import type { GuideMeMode } from '@/lib/messaging';
import { sendMessage } from '@/lib/messaging';
import { ExitConfirmation } from './ExitConfirmation';
import { ReplayFailures } from './ReplayFailures';
import { ReplayModeSwitch } from './ReplayModeSwitch';
import { ReplayParametersDialog } from './ReplayParametersDialog';
import { ReplayTransport } from './ReplayTransport';
import { SkippedSteps } from './SkippedSteps';
import { StepBreakpointButton } from './StepBreakpointButton';

interface GuideMeViewProps {
  guideId: string;
  onExit: () => void;
  onComplete: (guideId: string) => void;
}

interface GuideData {
  guide: Guide;
  steps: Step[];
  screenshots: Map<string, Screenshot>;
}

export function GuideMeView({ guideId, onExit, onComplete }: GuideMeViewProps) {
  const [data, setData] = useState<GuideData | null>(null);
  const [loading, setLoading] = useState(true);
  const [session, setSession] = useState<GuideMeSession | null>(null);
  const [showExitConfirm, setShowExitConfirm] = useState(false);
  const [blockedStepIndex, setBlockedStepIndex] = useState<number | null>(null);
  const [stepDelayMs, setStepDelayMs] = useState<number>(STEP_DELAY.defaultMs);
  const [askParams, setAskParams] = useState(false);

  const loadGuide = useCallback(async () => {
    const result = await getGuide(guideId);
    if (!result) {
      setLoading(false);
      return;
    }
    setData(result);
    setLoading(false);
  }, [guideId]);

  useEffect(() => {
    loadGuide();
  }, [loadGuide]);

  useEffect(() => {
    const handler = (changes: Record<string, { newValue?: unknown }>) => {
      if (changes[BLOCKED_KEY]) {
        setBlockedStepIndex((changes[BLOCKED_KEY].newValue as number | null) ?? null);
      }
      if (!changes[SESSION_KEY]) return;
      const next = changes[SESSION_KEY].newValue as GuideMeSession | null;
      if (!next) return;
      if (!next.active) {
        onComplete(guideId);
        return;
      }
      setSession(next);
    };

    browser.storage.local.onChanged.addListener(handler);
    return () => browser.storage.local.onChanged.removeListener(handler);
  }, [guideId, onComplete]);

  useEffect(() => {
    browser.storage.local.get([SESSION_KEY, BLOCKED_KEY]).then((result: Record<string, unknown>) => {
      const next = result[SESSION_KEY] as GuideMeSession | null;
      if (next?.active) setSession(next);
      setBlockedStepIndex((result[BLOCKED_KEY] as number | null) ?? null);
    });
  }, []);

  useEffect(() => {
    localStorage
      .get(['replayStepDelayMs'])
      .then(({ replayStepDelayMs }) => setStepDelayMs(readStepDelayMs(replayStepDelayMs)));
  }, []);

  const startReplay = useCallback(
    (overrides: Record<string, string> | undefined) =>
      sendMessage('startReplay', overrides ? { overrides } : {}).catch(() => {}),
    [],
  );
  const startWithParams = useCallback(
    (overrides: Record<string, string> | undefined) => {
      setAskParams(false);
      void startReplay(overrides);
    },
    [startReplay],
  );

  const steps = actionSteps(data?.steps ?? []);
  const numbers = stepNumbers(data?.steps ?? []);
  const activeStepIndex = session?.activeStepIndex ?? 0;
  const replay = session?.replay ?? null;
  const mode: GuideMeMode = replay ? 'auto' : 'guide';
  const inPlay = effectiveSteps(steps);
  const playIndices = inPlay.map((step) => steps.indexOf(step));
  const skipped = steps.filter((step) => !inPlay.includes(step));
  const automating = replay !== null && !replayHolds(replay ?? undefined, activeStepIndex);
  const failures = replay ? replay.failures.filter((failure) => failure.stepIndex >= activeStepIndex) : [];
  const viewedStep = steps[activeStepIndex] ?? null;
  const viewedScreenshot = viewedStep ? data?.screenshots.get(viewedStep.id) : undefined;

  if (loading) return <p className="text-sm text-purple p-4">{i18n.t('common.loading')}</p>;
  if (!data) return <p className="text-sm text-purple p-4">{i18n.t('guideme.guideNotFound')}</p>;

  const totalSteps = steps.length;
  const viewedIsManual = viewedStep ? stepRequiresManual(viewedStep, viewedScreenshot) : false;
  const showRoadblock = !viewedIsManual && !automating && blockedStepIndex === activeStepIndex;
  const goTo = (stepIndex: number) => sendMessage('guideMeGoTo', { stepIndex }).catch(() => {});
  const switchMode = (next: GuideMeMode) => {
    if (next === 'auto') {
      setAskParams(true);
      return;
    }
    setAskParams(false);
    void sendMessage('stopReplay', undefined).catch(() => {});
  };
  const changeStepDelay = (ms: number) => {
    setStepDelayMs(ms);
    void localStorage.set({ replayStepDelayMs: ms }).catch(() => {});
  };

  return (
    <div className="min-h-screen bg-card flex flex-col relative">
      {showExitConfirm && <ExitConfirmation onCancel={() => setShowExitConfirm(false)} onConfirm={onExit} />}
      {askParams && (
        <ReplayParametersDialog guideId={guideId} onCancel={() => setAskParams(false)} onStart={startWithParams} />
      )}
      <div className="px-4 pt-3 pb-2 flex items-center gap-2">
        <button
          type="button"
          onClick={() => setShowExitConfirm(true)}
          aria-label={i18n.t('guideme.exitTitle')}
          className="shrink-0 p-1 rounded text-purple hover:text-foreground"
        >
          <ArrowLeft size={18} />
        </button>
        <span className="flex-1 text-sm font-semibold text-foreground truncate">{data.guide.title}</span>
        <span className="shrink-0 flex items-center gap-1.5 text-[11px] font-medium px-2 py-0.5 rounded-full bg-success/10 text-success">
          <span className="w-1.5 h-1.5 rounded-full bg-success" />
          {i18n.t('guideme.live')}
        </span>
      </div>

      <div className="px-4 pb-2">
        <ReplayModeSwitch value={mode} onChange={switchMode} />
      </div>

      <div className="px-4 pb-3 flex gap-1" data-guide-me-progress>
        {steps.map((step, idx) => (
          <div
            key={step.id}
            className={`flex-1 h-[3px] rounded-[1.5px] ${
              idx < activeStepIndex
                ? 'bg-success'
                : idx === activeStepIndex
                  ? 'bg-accent'
                  : skipped.includes(step)
                    ? 'bg-secondary'
                    : 'bg-border'
            }`}
          />
        ))}
      </div>

      {skipped.length > 0 && (
        <div className="px-4">
          <SkippedSteps steps={skipped} numbers={numbers} screenshots={data.screenshots} />
        </div>
      )}

      <div className="px-4 pb-3">
        <div className="bg-card rounded-2xl border border-border shadow-sm overflow-hidden">
          <div className="p-4 pb-3">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold bg-secondary text-accent px-2.5 py-1 rounded-full mb-2.5">
              <span className="w-5 h-5 rounded-full bg-accent text-on-solid flex items-center justify-center text-[10px] font-bold">
                {activeStepIndex + 1}
              </span>
              {i18n.t('guideme.stepOf', [String(activeStepIndex + 1), String(totalSteps)])}
            </span>
            <p className="text-[15px] font-semibold text-foreground leading-snug">
              {viewedStep?.description || i18n.t('guideme.noDescription')}
            </p>
            {viewedStep?.url && (
              <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground mt-1.5">
                <FaviconImg domain={extractDomain(viewedStep.url)} size={14} className="rounded-full" />
                {extractDomain(viewedStep.url)}
              </span>
            )}
          </div>

          {viewedScreenshot && (
            <ScreenshotView
              key={viewedScreenshot.id}
              screenshot={viewedScreenshot}
              alt={i18n.t('guideme.stepOf', [String(activeStepIndex + 1), String(totalSteps)])}
              crop
              readOnly
              className="mx-4 mb-3"
            />
          )}

          {(viewedIsManual || showRoadblock) && (
            <p className="mx-4 mb-3 flex items-start gap-2 rounded-lg bg-secondary p-3 text-[12px] leading-relaxed text-foreground">
              <TriangleAlert size={14} className="shrink-0 mt-0.5 text-accent" />
              {viewedIsManual ? i18n.t('guideme.manualStep') : i18n.t('guideme.roadblock')}
            </p>
          )}

          {replay && (
            <ReplayTransport
              status={replay.status}
              stepDelayMs={stepDelayMs}
              onStepDelayChange={changeStepDelay}
              onPlay={() => void sendMessage('resumeReplay', undefined).catch(() => {})}
              onPause={() => void sendMessage('pauseReplay', undefined).catch(() => {})}
              onStep={() => void sendMessage('stepReplay', undefined).catch(() => {})}
              onStop={() => void sendMessage('stopReplay', undefined).catch(() => {})}
            />
          )}

          <ReplayFailures failures={failures} steps={steps} onGoTo={goTo} />

          <div className="flex items-center justify-between px-4 pb-3">
            <button
              type="button"
              onClick={() => goTo(playIndices.filter((idx) => idx < activeStepIndex).at(-1) ?? activeStepIndex)}
              disabled={!playIndices.some((idx) => idx < activeStepIndex)}
              className="flex items-center gap-1 text-xs font-medium text-purple hover:text-foreground disabled:opacity-30 disabled:cursor-not-allowed"
            >
              <ChevronLeft size={14} />
              {i18n.t('guideme.prev')}
            </button>
            <button
              type="button"
              onClick={() => sendMessage('guideMeStepCompleted', { stepIndex: activeStepIndex }).catch(() => {})}
              className="flex items-center gap-1 text-xs font-medium text-purple hover:text-foreground disabled:opacity-30 disabled:cursor-not-allowed"
            >
              {activeStepIndex === playIndices.at(-1) ? i18n.t('guideme.finish') : i18n.t('guideme.next')}
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      </div>

      <div className="flex-1 px-4 pb-4 overflow-y-auto">
        {inPlay.map((step) => {
          const idx = steps.indexOf(step);
          const isDone = idx < activeStepIndex;
          const isActive = idx === activeStepIndex;
          return (
            <div key={step.id} className="flex items-start gap-1">
              {replay && (
                <StepBreakpointButton
                  stepIndex={idx}
                  on={replay.breakpoints.includes(idx)}
                  onToggle={(stepIndex, on) => void sendMessage('replayBreakpoint', { stepIndex, on }).catch(() => {})}
                />
              )}
              <button
                type="button"
                onClick={() => goTo(idx)}
                className={`flex-1 min-w-0 flex items-start gap-2.5 py-2 px-2 rounded-lg text-left transition-colors ${
                  isActive ? 'bg-secondary' : 'hover:bg-secondary/50'
                }`}
              >
                {isDone ? (
                  <span className="shrink-0 w-5 h-5 rounded-full bg-done text-done-foreground flex items-center justify-center mt-0.5">
                    <Check size={12} strokeWidth={3} />
                  </span>
                ) : isActive ? (
                  <span className="shrink-0 w-5 h-5 rounded-full bg-accent flex items-center justify-center text-[10px] font-bold text-on-solid mt-0.5">
                    {idx + 1}
                  </span>
                ) : (
                  <span className="shrink-0 w-5 h-5 rounded-full border-2 border-border flex items-center justify-center text-[10px] font-medium text-muted-foreground mt-0.5">
                    {idx + 1}
                  </span>
                )}
                <span
                  className={`text-[13px] leading-snug ${
                    isDone
                      ? 'text-muted-foreground'
                      : isActive
                        ? 'font-semibold text-foreground'
                        : 'text-muted-foreground/60'
                  }`}
                >
                  {step.description}
                </span>
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
