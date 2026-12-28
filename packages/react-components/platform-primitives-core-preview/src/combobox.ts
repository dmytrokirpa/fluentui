import { definePrimitive, partId } from './definePrimitive';
import { onFormReset } from './form';
import { isOpen, openableOptions, openableSurface, setOpen, updateOpen, type OpenableOptions } from './openable';
import { positioningOptions, positioningStyle, type PositioningOptions } from './positioning';
import type { InstanceContext, RenderContext } from './types';

export interface ComboboxOptions extends OpenableOptions, PositioningOptions {
  /** Controls the selected value. An empty string is no selection. */
  value?: string;
  defaultValue?: string;
  onValueChange?: (event: Event, data: { value: string }) => void;
  /** Accepts text that matches no option as value. Otherwise it is reverted when the input loses focus. */
  freeform?: boolean;
  /** How options are matched while typing. Use `none` to render matching options yourself, e.g. from a server. */
  filter?: 'contains' | 'starts-with' | 'none';
}

export interface ComboboxState {
  value: string;
  /** Mirrors the state owned by the browser. The input does not invoke the surface, so it is not exposed natively. */
  open: boolean;
  active?: { value: string; id: string };
  /** Values of the options that do not match the text. */
  filtered: ReadonlySet<string>;
  /** Whether no option matches. */
  empty: boolean;
}

export interface ComboboxOptionProps {
  value: string;
}

type ComboboxContext = InstanceContext<ComboboxOptions, ComboboxState>;

const nothingFiltered = { filtered: new Set<string>(), empty: false };

const selectedValue = ({ options, state }: RenderContext<ComboboxOptions, ComboboxState>) =>
  options.value ?? state.value;

const patch = (ctx: ComboboxContext, changes: Partial<ComboboxState>) => ctx.setState({ ...ctx.state, ...changes });

const getInput = (ctx: ComboboxContext) => ctx.elements('input')[0] as HTMLInputElement | undefined;
const isExpanded = (ctx: ComboboxContext) => ctx.elements('surface').some(isOpen);

const optionValue = (option: HTMLElement) => option.dataset.value ?? '';
const optionLabel = (option: HTMLElement) => option.dataset.label ?? option.textContent!.trim().replace(/\s+/g, ' ');
const findOption = (ctx: ComboboxContext, value: string) =>
  ctx.elements('option').find(option => optionValue(option) === value);

/** Ignores case and diacritics. */
const normalize = (text: string) =>
  text
    .trim()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

/** Text that belongs to the selected value, restored when other text is not accepted. */
const committedText = new WeakMap<HTMLInputElement, string>();

/** Inputs and triggers close an open surface: the press already dismissed it, the click must not open it again. */
const pressedWhileOpen = new WeakSet<HTMLElement>();

function setText(ctx: ComboboxContext, text: string) {
  const input = getInput(ctx);
  if (input) {
    input.value = text;
    committedText.set(input, text);
  }
}

/** Options may be rendered after the input, e.g. once they were loaded. */
function initializeText(ctx: ComboboxContext) {
  const input = getInput(ctx);
  if (!input || committedText.has(input)) {
    return;
  }

  const value = selectedValue(ctx);
  const option = value ? findOption(ctx, value) : undefined;
  if (value && !option && !input.defaultValue && !ctx.options.freeform) {
    return;
  }

  // The user may have typed something before, e.g. while the page was loading.
  const typed = input.value !== input.defaultValue ? input.value : undefined;
  const text = option ? optionLabel(option) : input.defaultValue || value;
  // The default is what a form resets to.
  input.defaultValue = text;
  setText(ctx, text);
  if (typed !== undefined) {
    input.value = typed;
  }
}

function setSurfaceOpen(ctx: ComboboxContext, open: boolean) {
  setOpen(ctx, open, ctx.elements('control')[0] ?? getInput(ctx));
}

function setActive(ctx: ComboboxContext, option: HTMLElement | undefined) {
  if (option) {
    option.id ||= partId(ctx, 'option', optionValue(option));
  }
  patch(ctx, { active: option && { value: optionValue(option), id: option.id } });
  // `container` prevents that the page is scrolled as well, it is missing from the TypeScript version in use.
  option?.scrollIntoView({ block: 'nearest', container: 'nearest' } as ScrollIntoViewOptions);
}

const availableOptions = (ctx: ComboboxContext, filtered = ctx.state.filtered) =>
  ctx
    .elements('option')
    .filter(option => !filtered.has(optionValue(option)) && option.getAttribute('aria-disabled') !== 'true');

function moveActive(ctx: ComboboxContext, offset: number) {
  const options = availableOptions(ctx);
  const indexOf = (value: string | undefined) => options.findIndex(option => optionValue(option) === value);
  const current = indexOf(ctx.state.active?.value);
  const selected = indexOf(selectedValue(ctx));

  const next =
    current >= 0
      ? Math.min(Math.max(current + offset, 0), options.length - 1)
      : selected >= 0
      ? selected
      : offset > 0
      ? 0
      : options.length - 1;
  setActive(ctx, options[next]);
}

function select(event: Event, ctx: ComboboxContext, value: string, text: string) {
  const changed = value !== selectedValue(ctx);
  const input = getInput(ctx);
  if (changed && ctx.options.value !== undefined && !ctx.mirrored) {
    // The consumer may not accept the value, `update` sets the text if it does.
    if (input) {
      input.value = committedText.get(input) ?? '';
    }
  } else {
    setText(ctx, text);
  }
  patch(ctx, { value, active: undefined, ...nothingFiltered });
  setSurfaceOpen(ctx, false);
  if (changed) {
    ctx.options.onValueChange?.(event, { value });
    if (event.type !== 'reset') {
      // The browser does not report changes made by scripts. Runs after the consumer updated a controlled value.
      input?.ownerDocument.defaultView?.setTimeout(() => input.dispatchEvent(new Event('change', { bubbles: true })));
    }
  }
}

const selectOption = (event: Event, ctx: ComboboxContext, option: HTMLElement) =>
  select(event, ctx, optionValue(option), optionLabel(option));

/** Turns the text into a value: by selecting the option it names, clearing, accepting or reverting it. */
function commitText(event: Event, ctx: ComboboxContext) {
  const input = getInput(ctx)!;
  const committed = committedText.get(input) ?? '';
  const text = input.value.trim();

  if (input.value !== committed) {
    const match =
      text && availableOptions(ctx, new Set()).find(option => normalize(optionLabel(option)) === normalize(text));
    if (match) {
      return selectOption(event, ctx, match);
    }
    if (!text || ctx.options.freeform) {
      return select(event, ctx, text, text);
    }
    input.value = committed;
  }

  patch(ctx, { active: undefined, ...nothingFiltered });
  setSurfaceOpen(ctx, false);
}

function filterOptions(ctx: ComboboxContext, text: string) {
  const { filter = 'contains', freeform } = ctx.options;
  const query = normalize(text);
  const options = ctx.elements('option');

  if (!query || filter === 'none') {
    patch(ctx, { active: undefined, ...nothingFiltered });
    return;
  }

  const matches = (option: HTMLElement) => {
    const label = normalize(optionLabel(option));
    return filter === 'contains' ? label.includes(query) : label.startsWith(query);
  };
  const filtered = new Set(options.filter(option => !matches(option)).map(optionValue));
  patch(ctx, { active: undefined, filtered, empty: filtered.size === options.length });
  // The first option becomes active, but it may not be displayed yet.
  ctx.elements('surface').forEach(surface => surface.scrollTo(0, 0));
  if (!freeform) {
    // Enter and Tab complete the text. With free text they have to keep it.
    setActive(ctx, availableOptions(ctx)[0]);
  }
}

const press = {
  pointerdown(event: PointerEvent, ctx: ComboboxContext) {
    const element = event.currentTarget as HTMLElement;
    pressedWhileOpen[isExpanded(ctx) ? 'add' : 'delete'](element);
  },
  click(event: MouseEvent, ctx: ComboboxContext) {
    setSurfaceOpen(ctx, !pressedWhileOpen.delete(event.currentTarget as HTMLElement) && !isExpanded(ctx));
    getInput(ctx)?.focus();
  },
};

/** Keeps the focus in the input. */
const preventFocus = (event: MouseEvent) => event.preventDefault();

/**
 * Editable combobox: Popover API + anchor positioning. The platform has no counterpart that can be styled, so filtering,
 * the active option and the value are state of its own. Focus stays in the input.
 */
export const combobox = definePrimitive<ComboboxOptions, ComboboxState>()({
  name: 'combobox',
  options: {
    ...openableOptions,
    ...positioningOptions,
    value: 'string',
    defaultValue: 'string',
    onValueChange: 'event',
    freeform: 'boolean',
    filter: 'string',
  },
  state: ({ value, defaultValue = '' }) => ({ value: value ?? defaultValue, open: false, ...nothingFiltered }),
  update(ctx, previous) {
    updateOpen(ctx, previous);

    const { value } = ctx.options;
    // Mirrored options also change as a result of a selection, which already updated the text.
    if (value !== undefined && value !== previous.value && !(ctx.mirrored && value === ctx.state.value)) {
      const option = findOption(ctx, value);
      setText(ctx, option ? optionLabel(option) : value);
      patch(ctx, { value });
    }
  },
  parts: {
    /** Wraps the input and the trigger. The surface is anchored to it. */
    control: { tag: 'div', attrs: () => ({}) },
    input: {
      tag: 'input',
      attrs: ctx => ({
        type: 'text',
        role: 'combobox',
        autocomplete: 'off',
        'aria-autocomplete': 'list',
        'aria-expanded': `${ctx.state.open}`,
        'aria-controls': partId(ctx, 'listbox'),
        'aria-activedescendant': ctx.state.active?.id,
      }),
      on: {
        ...press,
        input(event: Event, ctx) {
          filterOptions(ctx, (event.currentTarget as HTMLInputElement).value);
          setSurfaceOpen(ctx, true);
        },
        keydown(event: KeyboardEvent, ctx) {
          const expanded = isExpanded(ctx);
          const active = expanded && ctx.state.active && findOption(ctx, ctx.state.active.value);

          if (event.isComposing) {
            return;
          }
          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            if (event.altKey) {
              setSurfaceOpen(ctx, event.key === 'ArrowDown');
            } else {
              setSurfaceOpen(ctx, true);
              moveActive(ctx, event.key === 'ArrowDown' ? 1 : -1);
            }
          } else if (expanded && (event.key === 'PageDown' || event.key === 'PageUp')) {
            event.preventDefault();
            moveActive(ctx, event.key === 'PageDown' ? 10 : -10);
          } else if (active && (event.key === 'Enter' || event.key === 'Tab')) {
            if (event.key === 'Enter') {
              event.preventDefault();
            }
            selectOption(event, ctx, active);
          } else if (event.key === 'Enter') {
            // Submits the form, which needs the value.
            commitText(event, ctx);
          }
        },
        blur(event: FocusEvent, ctx) {
          const input = event.currentTarget as HTMLInputElement;
          // The input keeps the focus if the window loses it.
          if ((input.getRootNode() as Document | ShadowRoot).activeElement !== input) {
            commitText(event, ctx);
          }
        },
      },
      mount(element, ctx) {
        const initialValue = ctx.state.value;
        initializeText(ctx);

        return onFormReset(element, event =>
          select(event, ctx, initialValue, (element as HTMLInputElement).defaultValue),
        );
      },
    },
    /** Button for the mouse. The keyboard and assistive technology use the input. */
    trigger: {
      tag: 'button',
      attrs: () => ({ type: 'button', tabindex: -1, 'aria-hidden': 'true' }),
      on: { ...press, mousedown: preventFocus },
    },
    surface: {
      ...openableSurface,
      tag: 'div',
      attrs: ctx => ({ id: partId(ctx, 'surface'), popover: 'auto' }),
      style: ctx => ({
        ...positioningStyle(ctx.options, { align: 'start' }),
        // The list must not cover the input. If it fits on neither side it shrinks, see the structure CSS.
        'position-try-fallbacks': 'flip-block, --shrink, --shrink flip-block',
        'overflow-y': 'auto',
        'box-sizing': 'border-box',
        'min-width': 'anchor-size(width)',
      }),
      on: {
        ...openableSurface.on,
        mousedown: preventFocus,
        toggle(event: ToggleEvent, ctx) {
          const open = event.newState === 'open';
          patch(ctx, open ? { open } : { open, active: undefined });
          if (open && !ctx.state.active) {
            findOption(ctx, selectedValue(ctx))?.scrollIntoView({
              block: 'nearest',
              container: 'nearest',
            } as ScrollIntoViewOptions);
          }
          openableSurface.on.toggle(event, ctx);
        },
      },
    },
    listbox: { tag: 'div', attrs: ctx => ({ id: partId(ctx, 'listbox'), role: 'listbox' }) },
    /** Its text is matched and shown in the input, unless it has a `data-label`. Use `aria-disabled` to disable it. */
    option: {
      tag: 'div',
      props: ['value'],
      attrs: (ctx, { value }: ComboboxOptionProps) => ({
        role: 'option',
        id: partId(ctx, 'option', value),
        hidden: ctx.state.filtered.has(value) ? true : undefined,
        'aria-selected': `${value === selectedValue(ctx)}`,
        'data-value': value,
        'data-active': value === ctx.state.active?.value ? '' : undefined,
      }),
      on: {
        click(event: MouseEvent, ctx) {
          const option = event.currentTarget as HTMLElement;
          if (option.getAttribute('aria-disabled') !== 'true') {
            selectOption(event, ctx, option);
          }
        },
      },
      mount: (_option, ctx) => initializeText(ctx),
    },
    /** Shown if no option matches. */
    empty: { tag: 'div', attrs: ctx => ({ role: 'status', hidden: ctx.state.empty ? undefined : true }) },
    /** Submits the value with a form. Without it, a `name` on the input submits the text. */
    field: { tag: 'input', attrs: ctx => ({ type: 'hidden', value: selectedValue(ctx) }) },
  },
});
