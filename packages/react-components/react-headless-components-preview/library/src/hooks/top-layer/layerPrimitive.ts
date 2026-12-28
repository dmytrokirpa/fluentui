import { definePrimitive, openableOptions, openableSurface, updateOpen } from '@fluentui/platform-primitives-core';
import type { OpenableOptions } from '@fluentui/platform-primitives-core';
import { isPopoverOpen } from './utils';

export type LayerOptions = OpenableOptions & {
  /** Opens with `showModal()`. The surface has to be a `<dialog>`, without a `popover` attribute. */
  modal?: boolean;
};

const noAttributes = () => ({});

/**
 * What the popover and the dialog of the shared core have in common: showing, hiding, focus return and reporting what
 * the browser opens and closes. The components render the markup. Turning `modal` off applies on the next open.
 */
export const layerPrimitive = definePrimitive<LayerOptions>()({
  name: 'layer',
  options: { ...openableOptions, modal: 'boolean' },
  state: noAttributes,
  update(ctx, previous) {
    const becameModal = ctx.options.modal && !previous.modal;
    const [surface] = ctx.elements('surface');
    if (becameModal && surface) {
      if (isPopoverOpen(surface)) {
        surface.hidePopover();
      }
      // The surface may render in a later commit than its parent.
      surface.removeAttribute('popover');
    }
    updateOpen(ctx, becameModal ? { ...previous, open: undefined } : previous);
  },
  parts: {
    trigger: { tag: 'button', attrs: noAttributes },
    surface: { ...openableSurface, tag: 'dialog', attrs: noAttributes },
  },
});
