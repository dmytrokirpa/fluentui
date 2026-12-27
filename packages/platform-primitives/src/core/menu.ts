import { definePrimitive, partId } from './definePrimitive';
import { openableOptions, openableSurface, setOpen, updateOpen, type OpenableOptions } from './openable';
import { positioningOptions, positioningStyle, type PositioningOptions } from './positioning';
import type { InstanceContext } from './types';

export interface MenuOptions extends OpenableOptions, PositioningOptions {}

type MenuContext = InstanceContext<MenuOptions, {}>;

const enabledItems = (ctx: MenuContext) =>
  ctx.elements('item').filter((item): item is HTMLButtonElement => !item.matches(':disabled'));

/** Surfaces that focus their last item when they are opened next. Opening is asynchronous if `open` is controlled. */
const focusLast = new WeakSet<HTMLElement>();

/** Picks the item the browser focuses as part of showing the popover, in the same task as the key press. */
function setAutoFocus(ctx: MenuContext, surface: HTMLElement) {
  const target = enabledItems(ctx).at(focusLast.delete(surface) ? -1 : 0);
  ctx.elements('item').forEach(item => item.toggleAttribute('autofocus', item === target));
}

/** Menu button: Popover API + invoker commands + focusgroup + anchor positioning. */
export const menu = definePrimitive<MenuOptions>()({
  name: 'menu',
  options: { ...openableOptions, ...positioningOptions },
  state: () => ({}),
  update: updateOpen,
  parts: {
    trigger: {
      tag: 'button',
      attrs: ctx => ({
        type: 'button',
        id: partId(ctx, 'trigger'),
        command: 'toggle-popover',
        commandfor: partId(ctx, 'surface'),
        'aria-haspopup': 'menu',
      }),
      on: {
        keydown(event: KeyboardEvent, ctx) {
          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            if (event.key === 'ArrowUp') {
              ctx.elements('surface').forEach(surface => focusLast.add(surface));
            }
            setOpen(ctx, true, event.currentTarget as HTMLElement);
          }
        },
      },
    },
    surface: {
      ...openableSurface,
      tag: 'div',
      attrs: ctx => ({
        id: partId(ctx, 'surface'),
        popover: 'auto',
        role: 'menu',
        focusgroup: 'menu',
        'aria-labelledby': partId(ctx, 'trigger'),
      }),
      style: ctx => positioningStyle(ctx.options, { align: 'start' }),
      on: {
        ...openableSurface.on,
        beforetoggle(event: ToggleEvent, ctx) {
          openableSurface.on.beforetoggle(event, ctx);
          if (event.newState === 'open' && !event.defaultPrevented) {
            setAutoFocus(ctx, event.currentTarget as HTMLElement);
          }
        },
        focusout(event: FocusEvent, ctx) {
          // An `auto` popover stays open when focus leaves it, a menu must not.
          const next = event.relatedTarget as Node | null;
          if (next && ![...ctx.elements('surface'), ...ctx.elements('trigger')].some(el => el.contains(next))) {
            setOpen(ctx, false);
          }
        },
      },
    },
    item: {
      tag: 'button',
      // Activating an item closes the menu. The command runs after the click listeners.
      attrs: ctx => ({
        type: 'button',
        role: 'menuitem',
        command: 'hide-popover',
        commandfor: partId(ctx, 'surface'),
      }),
    },
  },
});
