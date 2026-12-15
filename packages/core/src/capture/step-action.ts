export type DialogKind = 'alert' | 'confirm' | 'prompt';

export type StepAction =
  | 'click'
  | 'auxclick'
  | 'input'
  | 'copy'
  | 'paste'
  | 'cut'
  | 'drag'
  | 'navigate'
  | `keydown:${string}`
  | `dialog:${DialogKind}`;
