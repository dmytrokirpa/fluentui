/** The focused element in the tree of `element`. For a shadow root, `document.activeElement` is only the host. */
const getActiveElement = (element: Element): Element | null => {
  const root = element.getRootNode();
  return 'activeElement' in root ? (root as ShadowRoot).activeElement : element.ownerDocument.activeElement;
};

/** The focused control itself, also if it is in a shadow root. */
const getDeepActiveElement = (element: Element): HTMLElement | null => {
  let active = element.ownerDocument.activeElement;
  while (active?.shadowRoot?.activeElement) {
    active = active.shadowRoot.activeElement;
  }
  return active as HTMLElement | null;
};

/** Element that was focused before a surface was shown. */
const focusedBefore = new WeakMap<HTMLElement, HTMLElement | null>();
/** Whether focus was inside a surface when it started to close. Browsers may move focus before they report the close. */
const focusWasInside = new WeakMap<HTMLElement, boolean>();

export const beforeShow = (surface: HTMLElement): void => {
  focusedBefore.set(surface, getDeepActiveElement(surface));
  focusWasInside.delete(surface);
};

export const beforeHide = (surface: HTMLElement, inside = surface.contains(getActiveElement(surface))): void => {
  focusWasInside.set(surface, inside);
};

/**
 * Browsers restore focus to what was focused before a surface was shown, which may be nothing, e.g. if it was open from
 * the start. Unless `always` is set, only moves focus that would be lost: it stays where the browser or the user put it.
 */
export const returnFocus = (surface: HTMLElement, trigger: HTMLElement | undefined, always: boolean): void => {
  const active = getActiveElement(surface);
  const isInside = surface.contains(active);
  const isLost =
    (focusWasInside.get(surface) ?? isInside) && (isInside || !active || active === surface.ownerDocument.body);
  const target = trigger ?? focusedBefore.get(surface);

  // A close is reported twice, by the code that closed the surface and by the browser. Only take focus once.
  if ((isLost || (always && focusedBefore.has(surface))) && target?.isConnected) {
    target.focus();
  }
  focusWasInside.delete(surface);
  focusedBefore.delete(surface);
};
