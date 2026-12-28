import type { InstanceContext, PartDefinition } from './types';
import { beforeHide, beforeShow, returnFocus } from './focusReturn';

export interface OpenableOptions {
  /** Controls whether the surface is open. Leave undefined to let the browser own the state. */
  open?: boolean;
  /** Opens the surface when it is mounted. */
  defaultOpen?: boolean;
  /**
   * Moves focus from a closed surface to its trigger if the browser has nowhere to restore it to, e.g. because the
   * surface was open from the start. `always` also moves it from where the user put it outside of the surface, e.g. for
   * a non-modal dialog. An attribute can only turn it on.
   */
  returnFocus?: boolean | 'always';
  /** Called when the surface was opened or closed, or, if `open` is false, when the user asks to open it. */
  onOpenChange?: (event: Event, data: { open: boolean }) => void;
}

export const openableOptions = {
  open: 'boolean',
  defaultOpen: 'boolean',
  returnFocus: 'boolean',
  onOpenChange: 'event',
} as const;

type OpenableContext = InstanceContext<OpenableOptions, unknown>;

/** `ToggleEvent.source` and the options of `showPopover` are missing from the TypeScript version in use. */
type SourceToggleEvent = ToggleEvent & { source?: Element | null };
/** Neither is there in browsers without the Popover API, and `showModal` only in dialogs. */
interface Openable {
  open?: boolean;
  showPopover?(options: { source?: HTMLElement }): void;
  showModal?(): void;
}

/** Trigger whose request to open a controlled surface is pending. */
const requestedBy = new WeakMap<HTMLElement, HTMLElement>();

const isPopover = (surface: HTMLElement): boolean => surface.hasAttribute('popover');

const isOpenDialog = (surface: HTMLElement): boolean => (surface as Openable).open === true;

/** Whether an element is shown as a popover. Polyfills set a class where browsers don't know the selector. */
export const isPopoverOpen = (element: Element): boolean => {
  try {
    return element.matches(':popover-open');
  } catch {
    return element.classList.contains(':popover-open');
  }
};

/** Asks for the state instead of the kind of surface, the `popover` attribute may have changed since it was shown. */
export const isOpen = (surface: HTMLElement): boolean => isOpenDialog(surface) || isPopoverOpen(surface);

const onHide = (surface: HTMLElement, ctx: OpenableContext): void => {
  if (ctx.options.returnFocus) {
    returnFocus(surface, ctx.elements('trigger')[0], ctx.options.returnFocus === 'always');
  }
};

export function setOpen(ctx: OpenableContext, open: boolean, trigger?: HTMLElement): void {
  const [surface] = ctx.elements('surface');
  // Browsers can't show elements outside of a document, e.g. of an app rendered into a detached element.
  if (!surface || isOpen(surface) === open || (open && !surface.isConnected)) {
    return;
  }

  // Not left to `beforetoggle`, which some browsers don't fire for dialogs.
  (open ? beforeShow : beforeHide)(surface);

  if (open && isPopover(surface)) {
    const source = trigger ?? requestedBy.get(surface) ?? ctx.elements('trigger')[0];
    (surface as Openable).showPopover?.({ source });
  } else if (open) {
    (surface as Openable).showModal?.();
  } else if (isOpenDialog(surface)) {
    (surface as HTMLDialogElement).close();
  } else {
    surface.hidePopover();
  }

  if (!open && !isOpen(surface)) {
    onHide(surface, ctx);
  }
}

/** Only acts on changes, so that a re-render between closing and the `toggle` event does not reopen the surface. */
export function updateOpen(ctx: OpenableContext, previous: OpenableOptions): void {
  const { open } = ctx.options;
  if (open !== undefined && open !== previous.open) {
    setOpen(ctx, open);
  }
}

function notify(event: Event, ctx: OpenableContext, open: boolean) {
  const surface = event.currentTarget as HTMLElement;
  // The events are queued. Ignore them if the surface was opened or closed again in the meantime.
  if (isOpen(surface) !== open) {
    return;
  }
  if (!open) {
    onHide(surface, ctx);
  }
  if (ctx.options.open !== open) {
    ctx.options.onOpenChange?.(event, { open });
  }
}

/** Behavior shared by popover and dialog surfaces: mirrors the state owned by the browser to the consumer. */
export const openableSurface = {
  on: {
    beforetoggle(event: SourceToggleEvent, ctx: OpenableContext) {
      const surface = event.currentTarget as HTMLElement;
      if (event.newState === 'closed') {
        beforeHide(surface);
      } else if (ctx.options.open === false && !ctx.mirrored) {
        // Closing can't be vetoed on the web platform, opening can. Wait for the consumer to set `open`.
        event.preventDefault();
        if (event.source) {
          requestedBy.set(surface, event.source as HTMLElement);
        }
        // Consumers may react synchronously, but the surface can't be shown while it handles `beforetoggle`. Notify in a
        // task of its own, like `toggle`.
        surface.ownerDocument.defaultView?.setTimeout(() => ctx.options.onOpenChange?.(event, { open: true }));
      } else {
        beforeShow(surface);
      }
    },
    toggle(event: ToggleEvent, ctx: OpenableContext) {
      const open = event.newState === 'open';
      // Equal states: opened and closed again before the event. A consumer who opened the surface has to know.
      const changed = event.newState !== event.oldState || ctx.options.open !== undefined;
      // Dialogs report closing with `close`, in all browsers.
      if (changed && (open || isPopover(event.currentTarget as HTMLElement))) {
        notify(event, ctx, open);
      }
    },
    cancel(event: Event) {
      // Bubbles, e.g. from file inputs.
      if (event.target === event.currentTarget) {
        beforeHide(event.currentTarget as HTMLElement);
      }
    },
    focusout(event: FocusEvent) {
      const surface = event.currentTarget as HTMLElement;
      if (!isPopover(surface) && !isOpen(surface)) {
        // `close()` moves focus after the dialog was hidden. Browsers may not have announced it with `beforetoggle`.
        beforeHide(surface, true);
      }
    },
    close(event: Event, ctx: OpenableContext) {
      notify(event, ctx, false);
    },
  },
  mount(_surface: HTMLElement, ctx: OpenableContext) {
    if (ctx.options.open ?? ctx.options.defaultOpen) {
      setOpen(ctx, true);
    }
  },
} satisfies Partial<PartDefinition<OpenableOptions, unknown>>;
