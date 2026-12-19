import { extractDomain } from '@mimik/core/guides/domain';
import {
  AiFailureNotice,
  BrandMark,
  FinishButton,
  RecordingIconButton,
  ScreenshotView,
  StepSourceBadge,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@mimik/ui';
import {
  ChevronDown,
  ChevronUp,
  EyeOff,
  Loader2,
  Merge,
  Pause,
  Pencil,
  Play,
  Scissors,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { i18n } from '#imports';
import type { PauseReason } from '@/core/capture/machine';
import { actionSteps, stepNumbers } from '@/core/guides/blocks';
import {
  deleteStep,
  getGuide,
  getScreenshotsForSteps,
  getStepsForGuide,
  mergeSteps,
  reorderSteps,
  splitStep,
  updateStepDescription,
  updateStepInputValue,
} from '@/core/guides/service';
import type { Screenshot, Step } from '@/core/guides/types';
import { getActiveTab } from '@/lib/browser-api/get-active-tab';
import { localStorage } from '@/lib/browser-api/local-storage';
import { sendMessage } from '@/lib/messaging';
import type { PanelAiUpdate, PanelVoiceUpdate } from '@/lib/port/types';
import { timeAgo } from './lib/time-ago';
import { MicToggle } from './MicToggle';
import { VoiceStatus } from './VoiceStatus';

interface RecordingViewProps {
  guideId: string;
  referenceGuideId?: string | null;
  onStop: () => void;
  onDiscard: () => void;
  voice: PanelVoiceUpdate;
  aiFailure: PanelAiUpdate | null;
  paused: boolean;
  pauseReason: PauseReason | null;
}

interface LiveStep {
  step: Step;
  screenshot?: Screenshot;
}

interface ReferenceStep {
  id: string;
  number: number;
  description: string;
  screenshot?: Screenshot;
}

interface ReferenceGuide {
  title: string;
  steps: ReferenceStep[];
}

export function RecordingView({
  guideId,
  referenceGuideId,
  onStop,
  onDiscard,
  voice,
  aiFailure,
  paused,
  pauseReason,
}: RecordingViewProps) {
  const [steps, setSteps] = useState<LiveStep[]>([]);
  const [siteUrl, setSiteUrl] = useState('');
  const [voiceEnabled, setVoiceEnabled] = useState(false);
  const [reference, setReference] = useState<ReferenceGuide | null>(null);
  const [fallbackReferenceId, setFallbackReferenceId] = useState<string | null>(null);
  const activeReferenceId = referenceGuideId ?? fallbackReferenceId;
  const currentReferenceStep = reference?.steps[steps.length];
  const [showReference, setShowReference] = useState(true);
  const [showImages, setShowImages] = useState(false);
  const [openImageId, setOpenImageId] = useState<string | null>(null);
  const [preview, setPreview] = useState<{ id: string; top: number; left: number } | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [draftValue, setDraftValue] = useState('');
  const [, setTick] = useState(0);
  const bottomRef = useRef<HTMLDivElement>(null);
  const editInputRef = useRef<HTMLInputElement>(null);
  const previewTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const currentReferenceRef = useRef<HTMLLIElement>(null);

  const loadSteps = useCallback(async () => {
    const allSteps = await getStepsForGuide(guideId);
    const screenshotIds = allSteps.map((s) => s.screenshotId).filter(Boolean) as string[];
    const screenshotMap = await getScreenshotsForSteps(screenshotIds);

    setSteps(
      allSteps.map((step) => ({
        step,
        screenshot: screenshotMap.get(step.id),
      })),
    );

    if (allSteps.length > 0 && !siteUrl) {
      setSiteUrl(allSteps[0]!.url || '');
    }
  }, [guideId, siteUrl]);

  useEffect(() => {
    loadSteps();
    const interval = setInterval(loadSteps, 800);
    return () => clearInterval(interval);
  }, [loadSteps]);

  useEffect(() => {
    const interval = setInterval(() => setTick((t) => t + 1), 5000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (steps.length === 0) return;
    const scroll = () => bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    scroll();
    const t = setTimeout(scroll, 300);
    return () => clearTimeout(t);
  }, [steps.length]);

  useEffect(() => {
    getActiveTab().then((tab) => {
      if (tab?.url) setSiteUrl(tab.url);
    });
  }, []);

  useEffect(() => {
    if (editingId) editInputRef.current?.focus();
  }, [editingId]);

  useEffect(() => {
    if (!showImages) {
      setOpenImageId(null);
      setPreview(null);
    }
  }, [showImages]);

  useEffect(() => {
    if (!showReference || !showImages) return;
    setOpenImageId(currentReferenceStep?.screenshot ? currentReferenceStep.id : null);
  }, [showReference, showImages, currentReferenceStep]);

  useEffect(() => {
    if (!showReference || !currentReferenceStep) return;
    if (showImages && openImageId !== null && openImageId !== currentReferenceStep.id) return;
    const scroll = () => currentReferenceRef.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    scroll();
    const raf = requestAnimationFrame(scroll);
    return () => cancelAnimationFrame(raf);
  }, [showReference, showImages, currentReferenceStep, openImageId]);

  useEffect(
    () => () => {
      if (previewTimer.current) clearTimeout(previewTimer.current);
    },
    [],
  );

  const keepImagePreview = useCallback(() => {
    if (previewTimer.current) clearTimeout(previewTimer.current);
    previewTimer.current = null;
  }, []);

  const openImagePreview = useCallback((stepId: string, rect: DOMRect) => {
    if (previewTimer.current) clearTimeout(previewTimer.current);
    previewTimer.current = null;
    const width = 220;
    setPreview({
      id: stepId,
      top: rect.bottom + 4,
      left: Math.max(8, Math.min(rect.right - width, window.innerWidth - width - 8)),
    });
  }, []);

  const closeImagePreview = useCallback(() => {
    if (previewTimer.current) clearTimeout(previewTimer.current);
    previewTimer.current = setTimeout(() => setPreview(null), 120);
  }, []);

  useEffect(() => {
    if (import.meta.env.BROWSER === 'firefox') return;
    localStorage.get(['voiceEnabled']).then((stored) => setVoiceEnabled(stored.voiceEnabled === true));
  }, []);

  useEffect(() => {
    if (referenceGuideId) {
      setFallbackReferenceId(null);
      return;
    }
    setFallbackReferenceId(null);
    let cancelled = false;
    sendMessage('getState')
      .then((state) => {
        if (cancelled || !state) return;
        if (state.currentGuideId === guideId && state.referenceGuideId) {
          setFallbackReferenceId(state.referenceGuideId);
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [referenceGuideId, guideId]);

  useEffect(() => {
    if (!activeReferenceId) {
      setReference(null);
      return;
    }
    let cancelled = false;
    getGuide(activeReferenceId)
      .then((result) => {
        if (cancelled || !result) return;
        const numbers = stepNumbers(result.steps);
        setReference({
          title: result.guide.title,
          steps: actionSteps(result.steps).map((step) => ({
            id: step.id,
            number: numbers.get(step.id) ?? 0,
            description: step.description,
            screenshot: result.screenshots.get(step.id),
          })),
        });
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [activeReferenceId]);

  useEffect(() => {
    if (voice.phase !== 'error' || voice.reason !== 'permission-denied') return;
    setVoiceEnabled(false);
    void localStorage.set({ voiceEnabled: false });
  }, [voice.phase, voice.reason]);

  const handleBlur = useCallback(async () => {
    await sendMessage('enterBlurMode', undefined);
  }, []);

  const handlePause = useCallback(async () => {
    await sendMessage('pauseCapture', undefined);
  }, []);

  const handleResume = useCallback(async () => {
    await sendMessage(pauseReason === 'blur' ? 'exitBlurMode' : 'resumeCapture', undefined);
  }, [pauseReason]);

  const handleDeleteStep = useCallback(
    async (stepId: string) => {
      await deleteStep(guideId, stepId);
      await loadSteps();
    },
    [guideId, loadSteps],
  );

  const saveEdit = useCallback(async () => {
    if (!editingId) return;
    const current = steps.find((item) => item.step.id === editingId)?.step;
    const next = draft.trim();
    const nextValue = draftValue;
    setEditingId(null);
    if (!current) return;
    if (next && next !== current.description) await updateStepDescription(editingId, next, 'manual');
    if (current.action === 'input' && nextValue !== (current.inputValue ?? '')) {
      await updateStepInputValue(editingId, nextValue);
    }
    await loadSteps();
  }, [editingId, draft, draftValue, steps, loadSteps]);

  const handleUndo = useCallback(async () => {
    const last = steps.at(-1);
    if (!last) return;
    await handleDeleteStep(last.step.id);
  }, [steps, handleDeleteStep]);

  const moveStep = useCallback(
    async (index: number, delta: number) => {
      const target = index + delta;
      if (target < 0 || target >= steps.length) return;
      const ids = steps.map((item) => item.step.id);
      [ids[index], ids[target]] = [ids[target]!, ids[index]!];
      await reorderSteps(guideId, ids);
      await loadSteps();
    },
    [guideId, steps, loadSteps],
  );

  const handleMerge = useCallback(
    async (stepId: string) => {
      await mergeSteps(guideId, stepId);
      await loadSteps();
    },
    [guideId, loadSteps],
  );

  const handleSplit = useCallback(
    async (stepId: string) => {
      const copy = await splitStep(guideId, stepId);
      await loadSteps();
      if (!copy) return;
      setEditingId(copy.id);
      setDraft(copy.description);
      setDraftValue(copy.inputValue ?? '');
    },
    [guideId, loadSteps],
  );

  const previewStep = preview ? reference?.steps.find((item) => item.id === preview.id) : undefined;

  return (
    <div className="flex flex-col h-screen bg-card relative overflow-hidden">
      <div className="absolute top-3 left-1/2 -translate-x-1/2 z-10 flex items-center gap-2 px-4 py-1.5 rounded-full bg-card/90 backdrop-blur-sm border border-border shadow-sm">
        <span className={`w-2 h-2 rounded-full ${paused ? 'bg-accent' : 'bg-destructive animate-pulse'}`} />
        <span className="text-xs font-semibold text-foreground">
          {paused
            ? i18n.t(pauseReason === 'blur' ? 'recording.capturePausedBlur' : 'recording.capturePaused')
            : steps.length === 1
              ? i18n.t('recording.recording', [String(steps.length)])
              : i18n.t('recording.recordingPlural', [String(steps.length)])}
        </span>
      </div>

      <div className="shrink-0 px-4 pt-12 pb-2">
        {reference && reference.steps.length > 0 && (
          <div className="rounded-xl border border-border bg-secondary/40">
            <div className="flex items-center gap-2 px-3 py-2">
              <button
                type="button"
                onClick={() => setShowReference((value) => !value)}
                className="flex min-w-0 flex-1 items-center gap-2 text-left"
              >
                <span className="min-w-0 flex-1">
                  <span className="block text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    {i18n.t('recording.referenceTitle')}
                  </span>
                  <span className="block truncate text-[12px] font-medium text-foreground">{reference.title}</span>
                  <span className="block text-[10px] text-muted-foreground">
                    {i18n.t('recording.referenceProgress', [
                      String(Math.min(steps.length, reference.steps.length)),
                      String(reference.steps.length),
                    ])}
                  </span>
                </span>
                {showReference ? (
                  <ChevronUp size={14} className="shrink-0 text-muted-foreground" />
                ) : (
                  <ChevronDown size={14} className="shrink-0 text-muted-foreground" />
                )}
              </button>
              <fieldset
                aria-label={i18n.t('recording.referenceImages')}
                className="m-0 flex shrink-0 items-center gap-0.5 rounded-md border-0 bg-card p-0.5"
              >
                {[
                  { value: false, label: i18n.t('recording.referenceNoImages') },
                  { value: true, label: i18n.t('recording.referenceWithImages') },
                ].map((option) => (
                  <button
                    key={String(option.value)}
                    type="button"
                    aria-pressed={showImages === option.value}
                    onClick={() => setShowImages(option.value)}
                    className={`rounded px-1.5 py-0.5 text-[10px] font-medium transition-colors ${
                      showImages === option.value
                        ? 'bg-secondary text-foreground shadow-sm'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    {option.label}
                  </button>
                ))}
              </fieldset>
            </div>
            {showReference && (
              <ol
                className={`flex flex-col gap-1 overflow-y-auto px-3 pb-2.5 ${
                  showImages ? 'max-h-[240px]' : 'max-h-[140px]'
                }`}
              >
                {reference.steps.map((step, idx) => {
                  const done = idx < steps.length;
                  const current = idx === steps.length;
                  return (
                    <li
                      key={step.id}
                      ref={current ? currentReferenceRef : undefined}
                      data-current={current || undefined}
                      className={`relative -mx-1.5 flex items-start gap-2 rounded-md px-1.5 py-1 text-[12px] leading-snug ${
                        current
                          ? 'bg-card font-semibold text-foreground shadow-sm'
                          : done
                            ? 'text-muted-foreground'
                            : 'text-foreground'
                      }`}
                    >
                      <span
                        className={`mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full text-[9px] font-bold ${
                          done
                            ? 'bg-done text-done-foreground'
                            : current
                              ? 'bg-accent text-on-solid'
                              : 'bg-card text-accent'
                        }`}
                      >
                        {step.number}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block">{step.description}</span>
                        {showImages && step.screenshot && openImageId === step.id && (
                          <div
                            className="mt-1.5"
                            style={{
                              maxWidth: `${Math.round(160 * (step.screenshot.width / Math.max(1, step.screenshot.height)))}px`,
                            }}
                          >
                            <ScreenshotView screenshot={step.screenshot} alt={step.description} crop readOnly />
                          </div>
                        )}
                      </span>
                      {showImages && step.screenshot && (
                        <button
                          type="button"
                          onClick={() => setOpenImageId((prev) => (prev === step.id ? null : step.id))}
                          onMouseEnter={(event) =>
                            openImagePreview(step.id, event.currentTarget.getBoundingClientRect())
                          }
                          onMouseLeave={closeImagePreview}
                          className="shrink-0 self-start rounded px-1 py-0.5 text-[10px] font-medium text-accent transition-colors hover:bg-card"
                        >
                          {i18n.t(openImageId === step.id ? 'recording.hideImage' : 'recording.showImage')}
                        </button>
                      )}
                    </li>
                  );
                })}
              </ol>
            )}
          </div>
        )}
      </div>

      {preview &&
        previewStep?.screenshot &&
        createPortal(
          <div
            data-preview={previewStep.id}
            style={{ top: preview.top, left: preview.left }}
            className="fixed z-50 w-[220px] rounded-lg border border-border bg-card p-1 shadow-lg"
            onMouseEnter={keepImagePreview}
            onMouseLeave={closeImagePreview}
          >
            <ScreenshotView screenshot={previewStep.screenshot} alt={previewStep.description} crop readOnly />
          </div>,
          document.body,
        )}

      <div className="flex-1 min-h-0 overflow-y-auto">
        {steps.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full gap-3">
            <BrandMark size={64} />
            <div className="text-center">
              <p className="text-sm font-semibold text-foreground">{i18n.t('recording.readyTitle')}</p>
              <p className="text-xs text-muted-foreground mt-0.5">{i18n.t('recording.readySub')}</p>
            </div>
          </div>
        ) : (
          <div>
            {steps.map((liveStep, idx) => (
              <div key={liveStep.step.id}>
                <div className="px-4 pb-4 group">
                  {liveStep.screenshot && (
                    <div className="mb-2">
                      <ScreenshotView
                        screenshot={liveStep.screenshot}
                        alt={liveStep.step.description}
                        className="shadow-sm"
                        crop
                        animate
                        readOnly
                      />
                    </div>
                  )}
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      {editingId === liveStep.step.id ? (
                        <div
                          className="flex flex-col gap-1.5"
                          onBlur={(event) => {
                            if (!event.currentTarget.contains(event.relatedTarget as Node | null)) void saveEdit();
                          }}
                        >
                          <input
                            ref={editInputRef}
                            value={draft}
                            onChange={(event) => setDraft(event.target.value)}
                            onKeyDown={(event) => {
                              if (event.key === 'Enter') void saveEdit();
                              else if (event.key === 'Escape') setEditingId(null);
                            }}
                            className="w-full rounded-md border border-border bg-card px-2 py-1 text-[13px] font-medium leading-snug text-foreground outline-none focus:border-accent"
                          />
                          {liveStep.step.action === 'input' && (
                            <input
                              value={draftValue}
                              onChange={(event) => setDraftValue(event.target.value)}
                              onKeyDown={(event) => {
                                if (event.key === 'Enter') void saveEdit();
                                else if (event.key === 'Escape') setEditingId(null);
                              }}
                              placeholder={i18n.t('recording.inputValuePlaceholder')}
                              aria-label={i18n.t('recording.inputValue')}
                              className="w-full rounded-md border border-border bg-card px-2 py-1 text-[12px] leading-snug text-foreground outline-none focus:border-accent"
                            />
                          )}
                        </div>
                      ) : liveStep.step.aiPending ? (
                        <p className="flex items-center gap-1.5 text-[13px] font-medium leading-snug text-muted-foreground">
                          <Loader2 size={13} className="animate-spin" />
                          {i18n.t(
                            voice.phase === 'recording' || voice.phase === 'transcribing'
                              ? 'editor.transcribingStepDescription'
                              : 'editor.writingStepDescription',
                          )}
                        </p>
                      ) : (
                        <>
                          <p className="text-[13px] font-medium leading-snug text-foreground">
                            {liveStep.step.description}
                          </p>
                          {liveStep.step.action === 'input' && liveStep.step.inputValue && (
                            <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                              {i18n.t('recording.inputValue')}: {liveStep.step.inputValue}
                            </p>
                          )}
                        </>
                      )}
                      <span className="flex items-baseline gap-1.5 text-[10px] text-purple">
                        {!liveStep.step.aiPending && <StepSourceBadge source={liveStep.step.descriptionSource} />}
                        <span>
                          {timeAgo(liveStep.step.timestamp)} · {extractDomain(liveStep.step.url || siteUrl)}
                        </span>
                      </span>
                    </div>
                    <div className="flex shrink-0 items-center gap-0.5">
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <button
                            onClick={() => void moveStep(idx, -1)}
                            disabled={idx === 0}
                            aria-label={i18n.t('recording.moveUp')}
                            className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity motion-reduce:transition-none p-1 rounded text-border hover:text-accent disabled:opacity-20 disabled:pointer-events-none"
                          >
                            <ChevronUp size={13} />
                          </button>
                        </TooltipTrigger>
                        <TooltipContent align="end">{i18n.t('recording.moveUp')}</TooltipContent>
                      </Tooltip>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <button
                            onClick={() => void moveStep(idx, 1)}
                            disabled={idx === steps.length - 1}
                            aria-label={i18n.t('recording.moveDown')}
                            className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity motion-reduce:transition-none p-1 rounded text-border hover:text-accent disabled:opacity-20 disabled:pointer-events-none"
                          >
                            <ChevronDown size={13} />
                          </button>
                        </TooltipTrigger>
                        <TooltipContent align="end">{i18n.t('recording.moveDown')}</TooltipContent>
                      </Tooltip>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <button
                            onClick={() => void handleMerge(liveStep.step.id)}
                            disabled={idx === steps.length - 1}
                            aria-label={i18n.t('recording.mergeWithNext')}
                            className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity motion-reduce:transition-none p-1 rounded text-border hover:text-accent disabled:opacity-20 disabled:pointer-events-none"
                          >
                            <Merge size={13} />
                          </button>
                        </TooltipTrigger>
                        <TooltipContent align="end">{i18n.t('recording.mergeWithNext')}</TooltipContent>
                      </Tooltip>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <button
                            onClick={() => void handleSplit(liveStep.step.id)}
                            aria-label={i18n.t('recording.splitStep')}
                            className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity motion-reduce:transition-none p-1 rounded text-border hover:text-accent"
                          >
                            <Scissors size={13} />
                          </button>
                        </TooltipTrigger>
                        <TooltipContent align="end">{i18n.t('recording.splitStep')}</TooltipContent>
                      </Tooltip>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <button
                            onClick={() => {
                              setEditingId(liveStep.step.id);
                              setDraft(liveStep.step.description);
                              setDraftValue(liveStep.step.inputValue ?? '');
                            }}
                            aria-label={i18n.t('recording.editStep')}
                            className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity motion-reduce:transition-none p-1 rounded text-border hover:text-accent"
                          >
                            <Pencil size={13} />
                          </button>
                        </TooltipTrigger>
                        <TooltipContent align="end">{i18n.t('recording.editStep')}</TooltipContent>
                      </Tooltip>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <button
                            onClick={() => handleDeleteStep(liveStep.step.id)}
                            aria-label={i18n.t('recording.deleteStep')}
                            className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity motion-reduce:transition-none p-1 rounded text-border hover:text-destructive"
                          >
                            <X size={13} />
                          </button>
                        </TooltipTrigger>
                        <TooltipContent align="end">{i18n.t('recording.deleteStep')}</TooltipContent>
                      </Tooltip>
                    </div>
                  </div>
                </div>
                {idx < steps.length - 1 && <div className="mx-4 mb-4 h-px bg-border" />}
              </div>
            ))}
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      <div className="shrink-0 border-t border-border">
        <AiFailureNotice failure={aiFailure} />
        {import.meta.env.BROWSER !== 'firefox' && <VoiceStatus update={voice} enabled={voiceEnabled} paused={paused} />}
        <div className="px-4 py-2.5 flex items-center gap-1.5">
          <FinishButton onClick={onStop} />
          <RecordingIconButton
            label={i18n.t('recording.undoLastStep')}
            disabled={steps.length === 0}
            onClick={() => void handleUndo()}
          >
            <Undo2 />
          </RecordingIconButton>
          {import.meta.env.BROWSER !== 'firefox' && (
            <MicToggle
              enabled={voiceEnabled}
              live={voice.phase === 'recording'}
              paused={paused}
              onChange={setVoiceEnabled}
            />
          )}
          <RecordingIconButton label={i18n.t('recording.smartBlur')} disabled={paused} onClick={handleBlur}>
            <EyeOff />
          </RecordingIconButton>
          <RecordingIconButton
            label={i18n.t(paused ? 'recording.resumeCapture' : 'recording.pauseCapture')}
            tone={paused ? 'on' : 'default'}
            onClick={paused ? handleResume : handlePause}
          >
            {paused ? <Play /> : <Pause />}
          </RecordingIconButton>
          <RecordingIconButton label={i18n.t('recording.discard')} tone="danger" onClick={onDiscard}>
            <Trash2 />
          </RecordingIconButton>
        </div>
      </div>
    </div>
  );
}
