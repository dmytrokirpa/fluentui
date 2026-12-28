import type * as React from 'react';

export type ToggleEvent = Event & { newState?: 'open' | 'closed' };

/**
 * How an element enters the browser top layer.
 * - `auto`: `popover="auto"`. Light dismiss (Escape, click outside); closes other `auto` popovers that are not its ancestors.
 * - `hint`: `popover="hint"`. Light dismiss, but does not close `auto` popovers. Acts as `manual` where unsupported.
 * - `manual`: `popover="manual"`. No light dismiss; stays open until closed by React.
 */
export type PopoverMode = 'auto' | 'hint' | 'manual';

/**
 * What opened or closed the element.
 * - `light-dismiss`: any browser close: Escape, a click outside, another `auto` popover or a modal opening, a
 *   `popovertarget` or `commandfor` invoker, or `hidePopover()` from outside React. The browser does not say why a
 *   popover closed.
 * - `native-open`: the browser opened the element, e.g. a `popovertarget` or `commandfor` invoker.
 */
export type TopLayerOpenChangeType = 'light-dismiss' | 'native-open';

/**
 * Passed to `onOpenChange`. `event` is the native `toggle` event.
 */
export type TopLayerOpenChangeData = {
  type: TopLayerOpenChangeType;
  event: Event;
};

export type UseLayerOpenStateOptions = {
  /**
   * Whether the element is open. The component owns this state.
   */
  open: boolean;
  /**
   * How the element enters the top layer. The element's `popover` attribute must match.
   */
  mode: PopoverMode;
  /**
   * Called when the browser opens or closes the element; never for changes made through `open`. A browser close is
   * final: the element stays hidden even if `open` stays true. A browser open that leaves `open` false is hidden again.
   */
  onOpenChange?: (open: boolean, data: TopLayerOpenChangeData) => void;
  /**
   * Called after the element is shown: once per open, and again when a new element replaces the shown one.
   */
  onShow?: (element: HTMLElement) => void;
};

export type UseLayerEscapeOptions = {
  open: boolean;
  onEscape: (event: KeyboardEvent | React.KeyboardEvent) => void;
  /**
   * Which Escapes to handle:
   * - `manual`: only where the browser doesn't close the layer itself: `popover="manual"`, and `hint` where unsupported;
   * - `always`: every Escape for the layer, e.g. to report it before the browser closes a modal dialog.
   * @default 'manual'
   */
  when?: 'manual' | 'always';
  /**
   * Where Escape is caught:
   * - `layer`: merge the returned `onKeyDown` into the element. Escape from a popover or dialog nested inside it is
   *   left alone; content portaled out of it still counts;
   * - `document`: a capture listener on the document while open, for layers that never hold focus, like a tooltip.
   * @default 'layer'
   */
  listen?: 'layer' | 'document';
  /**
   * Which document Escapes belong to this layer. Evaluated before selecting the newest shown layer.
   * Must be pure; it may be evaluated more than once per Escape.
   * Omit for document-wide handling. Only used with `listen: 'document'`.
   */
  scope?: (event: KeyboardEvent) => boolean;
};

export type UseLayerPresenceOptions = {
  open: boolean;
  /**
   * Unmount after the element closes and its exit animations end.
   * @default true
   */
  unmountOnClose?: boolean;
};

export type UseLayerPresenceReturn = {
  /**
   * Whether to render the element. Stays true until the exit finishes.
   */
  shouldRender: boolean;
};
