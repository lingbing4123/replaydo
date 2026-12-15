import { defineContentScript } from 'wxt/utils/define-content-script';

export default defineContentScript({
  matches: ['<all_urls>'],
  allFrames: true,
  world: 'MAIN',
  runAt: 'document_start',

  main() {
    type DialogKind = 'alert' | 'confirm' | 'prompt';
    type DialogFn = (message?: unknown) => unknown;

    let seq = 0;

    const wrap = (kind: DialogKind) => {
      const original = window[kind].bind(window) as DialogFn;
      const announce = (phase: 'open' | 'closed', id: number, message: string, result: string | null) => {
        const root = document.documentElement;
        root.dataset.mimikDialogId = String(id);
        root.dataset.mimikDialogPhase = phase;
        root.dataset.mimikDialogKind = kind;
        root.dataset.mimikDialogMessage = message;
        if (result !== null) root.dataset.mimikDialogResult = result;
        root.dispatchEvent(new CustomEvent('mimikplus:dialog'));
        delete root.dataset.mimikDialogId;
        delete root.dataset.mimikDialogPhase;
        delete root.dataset.mimikDialogKind;
        delete root.dataset.mimikDialogMessage;
        delete root.dataset.mimikDialogResult;
      };
      const wrapped = (message?: unknown) => {
        const text = message === undefined ? '' : String(message);
        const id = ++seq;
        announce('open', id, text, null);
        const result = original(text);
        const closed = result === undefined ? null : result;
        window.postMessage(
          { source: 'mimikplus-dialog', phase: 'closed', id: String(id), kind, message: text, result: closed },
          '*',
        );
        return result;
      };
      (window as unknown as Record<DialogKind, DialogFn>)[kind] = wrapped as DialogFn;
    };

    wrap('alert');
    wrap('confirm');
    wrap('prompt');
  },
});
