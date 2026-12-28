'use client';

import * as React from 'react';
import { createInstance } from '@fluentui/platform-primitives-core-preview';
import type { AnyPrimitive, OptionsOf, PartName } from '@fluentui/platform-primitives-core-preview';
import { useIsomorphicLayoutEffect } from '@fluentui/react-utilities';

type Bindings = Map<string, { element: HTMLElement; unbind: () => void }>;

const unbind = (bindings: Bindings, part: string) => {
  bindings.get(part)?.unbind();
  bindings.delete(part);
};

/**
 * Runs the behavior of a primitive from `@fluentui/platform-primitives-core-preview` on elements that React renders. The
 * component renders the markup and decides when a part is mounted. `definition` must be stable.
 *
 * The elements are compared after every commit, since a ref does not say when its element changes.
 */
export const usePrimitive = <D extends AnyPrimitive>(
  definition: D,
  options: OptionsOf<D>,
  parts: Partial<Record<PartName<D>, React.RefObject<HTMLElement | null>>>,
): void => {
  // The id is only used in markup.
  const [instance] = React.useState(() => createInstance(definition, '', options));
  const [bindings] = React.useState<Bindings>(() => new Map());

  useIsomorphicLayoutEffect(() => {
    const refs = Object.entries(parts) as [PartName<D>, React.RefObject<HTMLElement | null>][];

    // A replaced element must not react to the new options, and its replacement must not react to the old ones.
    refs.forEach(([part, ref]) => {
      if (bindings.get(part)?.element !== ref.current) {
        unbind(bindings, part);
      }
    });
    instance.setOptions(options);
    refs.forEach(([part, { current: element }]) => {
      if (element && !bindings.has(part)) {
        bindings.set(part, { element, unbind: instance.bind(part, element, () => ({})) });
      }
    });
  });

  useIsomorphicLayoutEffect(() => {
    const disconnect = instance.connect();
    return () => {
      disconnect();
      [...bindings.keys()].forEach(part => unbind(bindings, part));
    };
  }, [instance, bindings]);
};
