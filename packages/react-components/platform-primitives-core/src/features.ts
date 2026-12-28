export type PlatformFeature =
  | 'popover'
  | 'invoker-commands'
  | 'interest-invokers'
  | 'anchor-positioning'
  | 'focusgroup'
  | 'dialog-closedby';

/** Lists the features used by the primitives that a browser lacks, to load polyfills only where they are needed. */
export function getMissingFeatures(targetWindow: Window & typeof globalThis): PlatformFeature[] {
  const { HTMLElement, HTMLButtonElement, HTMLDialogElement, CSS } = targetWindow;

  const support: Record<PlatformFeature, boolean> = {
    popover: 'popover' in HTMLElement.prototype,
    'invoker-commands': 'commandForElement' in HTMLButtonElement.prototype,
    'interest-invokers': 'interestForElement' in HTMLButtonElement.prototype,
    'anchor-positioning': CSS.supports('position-area', 'block-end'),
    focusgroup: 'focusGroup' in HTMLElement.prototype,
    'dialog-closedby': 'closedBy' in HTMLDialogElement.prototype,
  };

  return (Object.keys(support) as PlatformFeature[]).filter(feature => !support[feature]);
}
