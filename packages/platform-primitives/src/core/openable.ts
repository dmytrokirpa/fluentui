import type { InstanceContext, PartDefinition } from './types';

export interface OpenableOptions {
  /** Controls whether the surface is open. Leave undefined to let the browser own the state. */
  open?: boolean;
  /** Opens the surface when it is mounted. */
  defaultOpen?: boolean;
  /** Called when the surface was opened or closed, or, if `open` is false, when the user asks to open it. */
  onOpenChange?: (event: Event, data: { open: boolean }) => void;
}

export const openableOptions = { open: 'boolean', defaultOpen: 'boolean', onOpenChange: 'event' } as const;

type OpenableContext = InstanceContext<OpenableOptions, unknown>;

/** `ToggleEvent.source` and the options of `showPopover` are missing from the TypeScript version in use. */
type SourceToggleEvent = ToggleEvent & { source?: Element | null };
type ShowPopover = (options: { source?: HTMLElement }) => void;

/** Trigger whose request to open a controlled surface is pending. */
const requestedBy = new WeakMap<HTMLElement, HTMLElement>();

export const isOpen = (surface: HTMLElement): boolean =>
  surface.matches(surface.localName === 'dialog' && !surface.hasAttribute('popover') ? '[open]' : ':popover-open');

export function setOpen(ctx: OpenableContext, open: boolean, trigger?: HTMLElement): void {
  const [surface] = ctx.elements('surface');
  if (!surface || isOpen(surface) === open) {
    return;
  }

  if (surface.hasAttribute('popover')) {
    if (open) {
      const source = trigger ?? requestedBy.get(surface) ?? ctx.elements('trigger')[0];
      (surface.showPopover as ShowPopover)({ source });
    } else {
      surface.hidePopover();
    }
  } else if (open) {
    (surface as HTMLDialogElement).showModal();
  } else {
    (surface as HTMLDialogElement).close();
  }
}

/** Only acts on changes, so that a re-render between closing and the `toggle` event does not reopen the surface. */
export function updateOpen(ctx: OpenableContext, previous: OpenableOptions): void {
  const { open } = ctx.options;
  if (open !== undefined && open !== previous.open) {
    setOpen(ctx, open);
  }
}

/** Behavior shared by popover and dialog surfaces: mirrors the state owned by the browser to the consumer. */
export const openableSurface = {
  on: {
    beforetoggle(event: SourceToggleEvent, ctx: OpenableContext) {
      if (event.newState === 'open' && ctx.options.open === false && !ctx.mirrored) {
        // Closing can't be vetoed on the web platform, opening can. Wait for the consumer to set `open`.
        const surface = event.currentTarget as HTMLElement;
        event.preventDefault();
        if (event.source) {
          requestedBy.set(surface, event.source as HTMLElement);
        }
        // Consumers may react synchronously, but the surface can't be shown while it handles `beforetoggle`. Notify in a
        // task of its own, like `toggle`.
        surface.ownerDocument.defaultView?.setTimeout(() => ctx.options.onOpenChange?.(event, { open: true }));
      }
    },
    toggle(event: ToggleEvent, ctx: OpenableContext) {
      const open = event.newState === 'open';
      // Equal states: opened and closed within the same task.
      if (event.newState !== event.oldState && ctx.options.open !== open) {
        ctx.options.onOpenChange?.(event, { open });
      }
    },
  },
  mount(_surface: HTMLElement, ctx: OpenableContext) {
    if (ctx.options.open ?? ctx.options.defaultOpen) {
      setOpen(ctx, true);
    }
  },
} satisfies Partial<PartDefinition<OpenableOptions, unknown>>;
