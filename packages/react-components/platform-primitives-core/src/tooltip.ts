import { definePrimitive, partId } from './definePrimitive';
import { openableOptions, openableSurface, updateOpen, type OpenableOptions } from './openable';
import { positioningOptions, positioningStyle, type PositioningOptions } from './positioning';

export interface TooltipOptions extends OpenableOptions, PositioningOptions {
  /** Whether the content names or describes the trigger. Use `inaccessible` if it only repeats visible text. */
  relationship?: 'label' | 'description' | 'inaccessible';
  /** Delay in milliseconds before showing and hiding. Defaults to the browser's `interest-delay`. */
  delay?: number;
}

/** Tooltip: interest invokers (hover, focus, long press) + `popover="hint"` + anchor positioning. */
export const tooltip = definePrimitive<TooltipOptions>()({
  name: 'tooltip',
  options: { ...openableOptions, ...positioningOptions, relationship: 'string', delay: 'number' },
  state: () => ({}),
  update: updateOpen,
  parts: {
    trigger: {
      tag: 'button',
      attrs: ctx => {
        const { relationship = 'description' } = ctx.options;
        const surface = partId(ctx, 'surface');
        return {
          type: 'button',
          interestfor: surface,
          'aria-labelledby': relationship === 'label' ? surface : undefined,
          'aria-describedby': relationship === 'description' ? surface : undefined,
        };
      },
      style: ({ options: { delay } }): Record<string, string> =>
        // The `interestfor` polyfill reads the custom property.
        delay === undefined ? {} : { 'interest-delay': `${delay}ms`, '--interest-delay': `${delay}ms` },
    },
    surface: {
      ...openableSurface,
      tag: 'div',
      attrs: ctx => ({ id: partId(ctx, 'surface'), popover: 'hint', role: 'tooltip' }),
      style: ctx => positioningStyle(ctx.options, { position: 'above' }),
    },
  },
});
