import type * as React from 'react';

export type ToggleEvent = Event & { newState?: 'open' | 'closed' };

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
