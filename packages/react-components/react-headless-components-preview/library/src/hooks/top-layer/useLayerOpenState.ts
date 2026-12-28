'use client';

import * as React from 'react';
import { useEventCallback, useForceUpdate, useIsomorphicLayoutEffect } from '@fluentui/react-utilities';
import { isPopoverOpen, log } from './utils';
import type { ToggleEvent, TopLayerOpenChangeData, UseLayerOpenStateOptions } from './types';
import { useElementListeners } from './useElementListeners';

const POPOVER_EVENTS = ['beforetoggle', 'toggle'];
const getPopoverEvents = () => POPOVER_EVENTS;

const showPopover = (element: HTMLElement): void => {
  if (isPopoverOpen(element)) {
    return;
  }

  if (typeof element.showPopover !== 'function') {
    if (process.env.NODE_ENV !== 'production') {
      log(
        'warn',
        'the Popover API is not supported in this browser. Include a popover polyfill for better browser support.',
      );
    }

    return;
  }

  try {
    element.showPopover();
  } catch {
    // It is not in the document.
  }
};

/**
 * Open state of a top-layer element, kept in sync with the browser: shows and hides the element with the Popover API,
 * and reports opens and closes the browser makes. Compose with `useLayerPresence` for mounting and exit animations.
 * Layers that can be a modal `<dialog>` or return focus use `usePrimitive` with `layerPrimitive` instead.
 */
export const useLayerOpenState = (
  ref: React.RefObject<HTMLElement | null>,
  options: UseLayerOpenStateOptions,
): void => {
  const { open, mode } = options;

  const [syncToken, resync] = React.useReducer((count: number) => count + 1, 0);
  const scheduleDevCloseCheck = useForceUpdate();

  const openRef = React.useRef(false);
  const shownElement = React.useRef<HTMLElement | null>(null);
  const shownPopoverMode = React.useRef<string | null>(null);
  const warnedNativeOpen = React.useRef(false);
  const devCloseCheckPending = React.useRef(false);

  const reportNativeClose = (data: TopLayerOpenChangeData) => {
    if (!openRef.current) {
      return;
    }

    options.onOpenChange?.(false, data);

    if (process.env.NODE_ENV !== 'production') {
      devCloseCheckPending.current = true;
      scheduleDevCloseCheck();
    }
  };

  const handleBeforeToggle = (event: Event) => {
    if ((event as ToggleEvent).newState !== 'closed') {
      shownPopoverMode.current = (event.currentTarget as HTMLElement).getAttribute('popover');
    }
  };

  const handleToggle = (event: Event) => {
    const element = event.currentTarget as HTMLElement;
    const newState = (event as ToggleEvent).newState;
    if ((newState === 'open') !== isPopoverOpen(element)) {
      return;
    }

    if (newState === 'open') {
      if (openRef.current) {
        return;
      }

      if (options.onOpenChange) {
        options.onOpenChange(true, { type: 'native-open', event });
      } else if (process.env.NODE_ENV !== 'production' && !warnedNativeOpen.current) {
        warnedNativeOpen.current = true;
        log(
          'warn',
          'the browser opened a top-layer element while `open` is false (e.g. a `popovertarget` invoker). ' +
            'Pass `onOpenChange` to sync it into React state.',
        );
      }

      resync();
      return;
    }

    if (openRef.current && element.getAttribute('popover') !== shownPopoverMode.current) {
      resync();
      return;
    }

    reportNativeClose({ type: 'light-dismiss', event });
  };

  const handleEvent = useEventCallback((event: Event) => {
    if (event.type === 'beforetoggle') {
      handleBeforeToggle(event);
    } else {
      handleToggle(event);
    }
  });

  useIsomorphicLayoutEffect(() => {
    if (open && openRef.current && ref.current !== shownElement.current) {
      resync();
    }

    if (process.env.NODE_ENV !== 'production' && devCloseCheckPending.current) {
      devCloseCheckPending.current = false;
      if (open) {
        log(
          'warn',
          '`open` stayed true after `onOpenChange(false)`. The browser already closed the element, so it stays ' +
            'hidden until `open` changes.',
        );
      }
    }
  });

  useElementListeners(ref, handleEvent, getPopoverEvents);

  useIsomorphicLayoutEffect(() => {
    const element = ref.current;
    const wasOpen = openRef.current;
    openRef.current = open;

    if (!open) {
      if (element && isPopoverOpen(element)) {
        element.hidePopover();
      }
      return;
    }

    const fresh = !wasOpen || shownElement.current !== element;
    shownElement.current = element;

    if (!element) {
      return;
    }

    showPopover(element);

    if (fresh && isPopoverOpen(element)) {
      options.onShow?.(element);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ref, open, mode, syncToken]);
};
