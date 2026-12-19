import { defineExtensionMessaging } from '@webext-core/messaging';
import type { GenerateGuideDescriptionResponse } from '@/core/capture/ai/guide-description';
import type { RewriteSelectionResponse } from '@/core/capture/ai/rewrite';
import type { CaptureStateUpdate } from '@/core/capture/capture-state-update';
import type {
  CaptureStepData,
  CaptureStepResponse,
  FinalizeInputStepData,
  FinalizeInputStepResponse,
  UpdateInputStepData,
  UpdateInputStepResponse,
} from '@/core/capture/sink';
import type { VoiceoverProviderKey } from '@/core/export/voiceover/providers';

interface StartRecordingData {
  url: string;
  insertTargetGuideId?: string;
  insertAtIndex?: number;
  referenceGuideId?: string;
}

interface StartRecordingResponse {
  guideId: string;
}

interface StopRecordingData {
  openGuide?: boolean;
}

interface StopRecordingResponse {
  success: boolean;
  guideId?: string;
  inserted?: boolean;
}

interface DiscardRecordingResponse {
  discarded: boolean;
}

type GuideMeMode = 'guide' | 'auto';

interface StartGuideMeData {
  guideId: string;
  mode?: GuideMeMode;
  overrides?: Record<string, string>;
}

interface StartGuideMeResponse {
  started: boolean;
  error?: string;
}

interface ReplayResponse {
  ok: boolean;
  error?: string;
}

interface StartReplayData {
  guideId?: string;
  overrides?: Record<string, string>;
}

interface ReplayStepFailedData {
  stepIndex: number;
  reason: string;
}

interface ReplayBreakpointData {
  stepIndex: number;
  on: boolean;
}

interface GuideMeStepCompletedData {
  stepIndex: number;
}

interface GuideMeStepCompletedResponse {
  advanced: boolean;
  completed?: boolean;
}

interface GuideMe_CancelResponse {
  cancelled: boolean;
}

interface GuideMe_GoToData {
  stepIndex: number;
}

interface GuideMe_GoToResponse {
  moved: boolean;
}

interface GenerateGuideDescriptionData {
  guideId: string;
}

interface RewriteSelectionData {
  text: string;
  instruction: string;
}

interface ValidateApiKeyData {
  provider: string;
  apiKey: string;
  baseUrl?: string;
  model?: string;
  headers?: Record<string, string>;
}

interface ValidateApiKeyResponse {
  valid: boolean;
  reason?: 'rejected' | 'network' | 'model-required' | 'model-invalid';
  models?: string[];
  warning?: 'cannot-spend';
}

interface ListVoicesData {
  provider: VoiceoverProviderKey;
  apiKey: string;
}

interface ListVoicesResponse {
  voices: { id: string; name: string }[];
}

interface EnterBlurModeResponse {
  entered: boolean;
}

interface StartNarrationResponse {
  started: boolean;
}

interface StopNarrationResponse {
  stopped: boolean;
}

interface ExitBlurModeResponse {
  exited: boolean;
}

interface PauseCaptureResponse {
  paused: boolean;
}

interface ResumeCaptureResponse {
  resumed: boolean;
}

interface MimikProtocol {
  getState(): CaptureStateUpdate;
  toggleCardInPage(tabId: number): void;
  removeStep(stepId: string): void;
  startRecording(data: StartRecordingData): StartRecordingResponse;
  stopRecording(data: StopRecordingData | undefined): StopRecordingResponse;
  discardRecording(): DiscardRecordingResponse;
  captureStep(data: CaptureStepData): CaptureStepResponse;
  updateInputStep(data: UpdateInputStepData): UpdateInputStepResponse;
  finalizeInputStep(data: FinalizeInputStepData): FinalizeInputStepResponse;
  markReplayUnconfirmed(stepId: string): void;
  startGuideMe(data: StartGuideMeData): StartGuideMeResponse;
  guideMeStepCompleted(data: GuideMeStepCompletedData): GuideMeStepCompletedResponse;
  guideMeCancel(): GuideMe_CancelResponse;
  guideMeGoTo(data: GuideMe_GoToData): GuideMe_GoToResponse;
  startReplay(data: StartReplayData): StartGuideMeResponse;
  pauseReplay(): ReplayResponse;
  resumeReplay(): ReplayResponse;
  stopReplay(): ReplayResponse;
  stepReplay(): ReplayResponse;
  replayBreakpoint(data: ReplayBreakpointData): ReplayResponse;
  replayStepFailed(data: ReplayStepFailedData): void;
  replaySync(): void;
  enterBlurMode(): EnterBlurModeResponse;
  exitBlurMode(): ExitBlurModeResponse;
  pauseCapture(): PauseCaptureResponse;
  resumeCapture(): ResumeCaptureResponse;
  startNarration(): StartNarrationResponse;
  stopNarration(): StopNarrationResponse;
  generateGuideDescription(data: GenerateGuideDescriptionData): GenerateGuideDescriptionResponse;
  validateApiKey(data: ValidateApiKeyData): ValidateApiKeyResponse;
  listVoices(data: ListVoicesData): ListVoicesResponse;
  rewriteSelection(data: RewriteSelectionData): RewriteSelectionResponse;
}

export type {
  CaptureStepData,
  CaptureStepResponse,
  GuideMe_GoToResponse,
  GuideMeMode,
  GuideMeStepCompletedResponse,
  ReplayResponse,
  StartGuideMeData,
  StartGuideMeResponse,
  StartReplayData,
};

export const { sendMessage, onMessage } = defineExtensionMessaging<MimikProtocol>({ breakError: true });
