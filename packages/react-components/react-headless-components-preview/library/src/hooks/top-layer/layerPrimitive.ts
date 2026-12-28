import {
  definePrimitive,
  openableOptions,
  openableSurface,
  updateOpen,
} from '@fluentui/platform-primitives-core-preview';
import type { InstanceContext, OpenableOptions } from '@fluentui/platform-primitives-core-preview';
import { isInTopLayer, isPopoverOpen, log } from './utils';

export type LayerOptions = OpenableOptions & {
  /** Opens with `showModal()`. The surface has to be a `<dialog>`, without a `popover` attribute. */
  modal?: boolean;
  /** Called after the surface is shown: once per open, and again when a new element replaces the shown one. */
  onShow?: (surface: HTMLElement) => void;
};

const noAttributes = () => ({});

/** Calls `onShow` if `change` shows the surface. */
const trackShow = (ctx: InstanceContext<LayerOptions, unknown>, change: () => void) => {
  const { open, modal, onShow } = ctx.options;
  const [surface] = ctx.elements('surface');
  const wasShown = !!surface && isInTopLayer(surface);

  change();

  if (process.env.NODE_ENV !== 'production' && open && !modal && surface && !('showPopover' in surface)) {
    log(
      'warn',
      'the Popover API is not supported in this browser. Include a popover polyfill for better browser support.',
    );
  }
  if (surface && !wasShown && isInTopLayer(surface)) {
    onShow?.(surface);
  }
};

/**
 * What the popover and the dialog of the shared core have in common: showing, hiding, focus return and reporting what
 * the browser opens and closes. The components render the markup, a popover opens in the mode of its `popover`
 * attribute. Turning `modal` off applies on the next open.
 */
export const layerPrimitive = definePrimitive<LayerOptions>()({
  name: 'layer',
  options: { ...openableOptions, modal: 'boolean', onShow: 'event' },
  state: noAttributes,
  update(ctx, previous) {
    const becameModal = ctx.options.modal && !previous.modal;
    const [surface] = ctx.elements('surface');
    if (!becameModal && ctx.options.open === previous.open) {
      return;
    }
    trackShow(ctx, () => {
      if (becameModal && surface) {
        if (isPopoverOpen(surface)) {
          surface.hidePopover();
        }
        // The surface may render in a later commit than its parent.
        surface.removeAttribute('popover');
      }
      updateOpen(ctx, becameModal ? { ...previous, open: undefined } : previous);
    });
  },
  parts: {
    trigger: { tag: 'button', attrs: noAttributes },
    surface: {
      ...openableSurface,
      tag: 'dialog',
      attrs: noAttributes,
      mount: (surface, ctx) => trackShow(ctx, () => openableSurface.mount(surface, ctx)),
    },
  },
});
