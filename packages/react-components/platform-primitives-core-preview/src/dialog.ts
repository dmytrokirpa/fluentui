import { definePrimitive, partId } from './definePrimitive';
import { openableOptions, openableSurface, updateOpen, type OpenableOptions } from './openable';

export interface DialogOptions extends OpenableOptions {
  /**
   * User actions that close the dialog, the values of the `closedby` attribute.
   * `any`: outside press and close requests such as Escape, `closerequest`: close requests, `none`: only explicitly.
   */
  dismiss?: 'any' | 'closerequest' | 'none';
}

/**
 * Modal dialog: `<dialog>` + invoker commands. Focus containment, focus restoration, inertness of the page and
 * stacking are the browser's. To guard closing, cancel the native `cancel` event.
 */
export const dialog = definePrimitive<DialogOptions>()({
  name: 'dialog',
  options: { ...openableOptions, dismiss: 'string' },
  state: () => ({}),
  update: updateOpen,
  parts: {
    trigger: {
      tag: 'button',
      attrs: ctx => ({
        type: 'button',
        command: 'show-modal',
        commandfor: partId(ctx, 'surface'),
        'aria-haspopup': 'dialog',
      }),
    },
    surface: {
      ...openableSurface,
      tag: 'dialog',
      attrs: ctx => ({
        id: partId(ctx, 'surface'),
        closedby: ctx.options.dismiss ?? 'any',
        // References to parts that are not rendered are ignored by browsers.
        'aria-labelledby': partId(ctx, 'title'),
        'aria-describedby': partId(ctx, 'description'),
      }),
    },
    title: { tag: 'h2', attrs: ctx => ({ id: partId(ctx, 'title') }) },
    description: { tag: 'p', attrs: ctx => ({ id: partId(ctx, 'description') }) },
    close: {
      tag: 'button',
      // Unlike `close`, `request-close` fires `cancel` first.
      attrs: ctx => ({ type: 'button', command: 'request-close', commandfor: partId(ctx, 'surface') }),
    },
  },
});
