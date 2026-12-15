import { i18n } from '#imports';
import { dialogMock } from '@/capture/dialog-annotations';
import type { CaptureSession } from '@/capture/session';
import type { ElementMeta } from '@/core/guides/types';
import { sendMessage } from '@/lib/messaging';

const SOURCE = 'mimikplus-dialog';

interface DialogInfo {
  id: string;
  kind: 'alert' | 'confirm' | 'prompt';
  message: string;
}

function dialogMeta(message: string): ElementMeta {
  const mock = dialogMock(message);
  return {
    source: 'dom',
    tag: 'dialog',
    cssSelector: 'html',
    textContent: message,
    ariaLabel: null,
    placeholder: null,
    altText: null,
    name: null,
    role: null,
    inputType: null,
    dataTestId: null,
    rect: mock.rect,
    devicePixelRatio: window.devicePixelRatio || 1,
  };
}

function readDialog(root: HTMLElement): DialogInfo | null {
  const id = root.dataset.mimikDialogId;
  const kind = root.dataset.mimikDialogKind;
  if (!id || (kind !== 'alert' && kind !== 'confirm' && kind !== 'prompt')) return null;
  return { id, kind, message: root.dataset.mimikDialogMessage ?? '' };
}

export function startDialogSteps(session: CaptureSession): () => void {
  const pending = new Map<string, { kind: 'alert' | 'confirm' | 'prompt'; message: string }>();

  const onDialogEvent = () => {
    const info = readDialog(document.documentElement);
    if (!info || !session.isActive || !session.guideId || pending.has(info.id)) return;
    pending.set(info.id, { kind: info.kind, message: info.message });
    void sendMessage('captureStep', {
      guideId: session.guideId,
      action: `dialog:${info.kind}`,
      elementMeta: dialogMeta(info.message),
      dialogAnnotations: dialogMock(info.message).annotations,
    });
  };

  const onClosed = (event: MessageEvent) => {
    const data = event.data as {
      source?: string;
      phase?: string;
      id?: string;
      result?: boolean | string | null;
    } | null;
    if (!data || data.source !== SOURCE || data.phase !== 'closed') return;
    const entry = pending.get(data.id !== undefined ? String(data.id) : '');
    if (!entry || !session.isActive || !session.guideId) return;
    pending.delete(data.id!);
    const cancelled =
      (entry.kind === 'confirm' && data.result === false) ||
      (entry.kind === 'prompt' && (data.result === null || data.result === undefined));
    const ok = !cancelled;
    void (async () => {
      const stepId = await sendMessage('captureStep', {
        guideId: session.guideId!,
        action: `dialog:${entry.kind}`,
        elementMeta: dialogMeta(entry.message),
      }).then((r) => ('stepId' in r ? r.stepId : null));
      if (!stepId) return;
      const inputValue = entry.kind === 'prompt' && ok ? String(data.result) : undefined;
      const description = ok
        ? entry.kind === 'prompt'
          ? i18n.t('steps.dialogAnswer', [entry.message, String(data.result)])
          : i18n.t('steps.dialogOkClicked', [entry.message])
        : i18n.t('steps.dialogCancelClicked', [entry.message]);
      void sendMessage('updateInputStep', { stepId, description, inputValue });
    })();
  };

  document.documentElement.addEventListener('mimikplus:dialog', onDialogEvent);
  window.addEventListener('message', onClosed);

  return () => {
    document.documentElement.removeEventListener('mimikplus:dialog', onDialogEvent);
    window.removeEventListener('message', onClosed);
  };
}
