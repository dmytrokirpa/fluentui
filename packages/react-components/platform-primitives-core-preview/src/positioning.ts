import type { Style } from './types';

export interface PositioningOptions {
  /** Side of the trigger the surface is placed on. */
  position?: 'above' | 'below' | 'before' | 'after';
  /** Edge of the trigger the surface is aligned with. */
  align?: 'start' | 'center' | 'end';
  /** Distance to the trigger in pixels. */
  offset?: number;
}

export const positioningOptions = { position: 'string', align: 'string', offset: 'number' } as const;

/**
 * Translates Fluent positioning options to CSS anchor positioning.
 *
 * There is no `anchor-name`: `commandfor`, `interestfor` and `showPopover({ source })` make the invoker the implicit
 * anchor, which also lets several triggers share a surface. Logical keywords take care of RTL, `position-try-fallbacks`
 * of flipping (margins are flipped along).
 */
export function positioningStyle(options: PositioningOptions, defaults: PositioningOptions = {}): Style {
  // Not a spread: adapters may pass options that are explicitly undefined.
  const position = options.position ?? defaults.position ?? 'below';
  const align = options.align ?? defaults.align ?? 'center';
  const offset = options.offset ?? defaults.offset ?? 0;

  const vertical = position === 'above' || position === 'below';
  const atStart = position === 'above' || position === 'before';
  const [mainAxis, crossAxis] = vertical ? ['block', 'inline'] : ['inline', 'block'];

  const side = `${mainAxis}-${atStart ? 'start' : 'end'}`;
  // A surface aligned with the start edge of the trigger grows towards the end, and vice versa.
  const span = { start: ` span-${crossAxis}-end`, center: '', end: ` span-${crossAxis}-start` }[align];

  return {
    'position-area': side + span,
    'position-try-fallbacks': `flip-${mainAxis}, flip-${crossAxis}, flip-${mainAxis} flip-${crossAxis}`,
    // The UA stylesheet centers popovers in the viewport.
    inset: 'auto',
    // A custom property, so that the generated stylesheet can leave the offset to the author.
    '--surface-offset': `${offset}px`,
    [`margin-${mainAxis}`]: atStart ? '0 var(--surface-offset)' : 'var(--surface-offset) 0',
    [`margin-${crossAxis}`]: '0',
  };
}
