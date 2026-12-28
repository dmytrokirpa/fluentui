import { definePrimitive, popover, updateOpen } from '@fluentui/platform-primitives-core';
import type { PopoverOptions } from '@fluentui/platform-primitives-core';

/**
 * The shared popover, which can also open as a modal dialog. The surface has to be a `<dialog>` without a `popover`
 * attribute for it.
 */
export const popoverPrimitive = definePrimitive<PopoverOptions & { modal?: boolean }>()({
  ...popover,
  options: { ...popover.options, modal: 'boolean' },
  update(ctx, previous) {
    const becameModal = ctx.options.modal && !previous.modal;
    if (becameModal) {
      // The surface renders in a later commit than the popover. Without the attribute, the browser closes it.
      ctx.elements('surface')[0]?.removeAttribute('popover');
    }
    updateOpen(ctx, becameModal ? { ...previous, open: undefined } : previous);
  },
});
