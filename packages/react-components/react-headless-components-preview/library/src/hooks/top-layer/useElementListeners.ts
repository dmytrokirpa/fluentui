'use client';

import * as React from 'react';
import { useIsomorphicLayoutEffect } from '@fluentui/react-utilities';

type Subscription = {
  element: HTMLElement | null;
  abort: () => void;
};

const NO_SUBSCRIPTION: Subscription = { element: null, abort: () => undefined };

/**
 * Keeps `listener` attached to `ref.current` for the event `types`, which must not change. Checks after every commit,
 * since a ref does not say when its element changes, but only resubscribes when the element changes. `listener` must be
 * stable, e.g. from `useEventCallback`. With `capture`, it runs before the element's own bubble listeners.
 */
export const useElementListeners = (
  ref: React.RefObject<HTMLElement | null>,
  listener: (event: Event) => void,
  types: string[],
  capture = false,
): void => {
  const subscription = React.useRef(NO_SUBSCRIPTION);

  useIsomorphicLayoutEffect(() => {
    const element = ref.current;
    if (element === subscription.current.element) {
      return;
    }

    subscription.current.abort();
    subscription.current = NO_SUBSCRIPTION;

    if (!element) {
      return;
    }

    const controller = new AbortController();
    types.forEach(type => element.addEventListener(type, listener, { capture, signal: controller.signal }));
    subscription.current = { element, abort: () => controller.abort() };
  });

  useIsomorphicLayoutEffect(
    () => () => {
      subscription.current.abort();
      subscription.current = NO_SUBSCRIPTION;
    },
    [],
  );
};
