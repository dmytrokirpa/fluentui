import { definePrimitive, partId } from './definePrimitive';
import { openableOptions, openableSurface, updateOpen, type OpenableOptions } from './openable';
import { positioningOptions, positioningStyle, type PositioningOptions } from './positioning';

export interface PopoverOptions extends OpenableOptions, PositioningOptions {
  /** `auto` closes on Escape, on outside press and when another popover opens. `manual` only closes explicitly. */
  dismiss?: 'auto' | 'manual';
}

/** Click-triggered surface: Popover API + invoker commands + anchor positioning. */
export const popover = definePrimitive<PopoverOptions>()({
  name: 'popover',
  options: { ...openableOptions, ...positioningOptions, dismiss: 'string' },
  state: () => ({}),
  update: updateOpen,
  parts: {
    trigger: {
      tag: 'button',
      // The browser exposes the expanded state and the relation to the surface to assistive technology.
      attrs: ctx => ({ type: 'button', command: 'toggle-popover', commandfor: partId(ctx, 'surface') }),
    },
    surface: {
      ...openableSurface,
      tag: 'div',
      attrs: ctx => ({ id: partId(ctx, 'surface'), popover: ctx.options.dismiss ?? 'auto', role: 'group' }),
      style: ctx => positioningStyle(ctx.options),
    },
    close: {
      tag: 'button',
      attrs: ctx => ({ type: 'button', command: 'hide-popover', commandfor: partId(ctx, 'surface') }),
    },
  },
});
