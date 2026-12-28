import type {
  AnyPrimitive,
  Attributes,
  InstanceContext,
  OptionsOf,
  PartDefinition,
  PartName,
  PrimitiveDefinition,
  RenderContext,
  StateOf,
  Style,
} from './types';

/**
 * Declares a primitive. Curried so that `Options` and `State` are explicit while the parts are inferred.
 */
export const definePrimitive =
  <Options, State = {}>() =>
  <Parts extends Record<string, PartDefinition<Options, State>>>(
    definition: PrimitiveDefinition<Options, State, Parts>,
  ): PrimitiveDefinition<Options, State, Parts> =>
    definition;

/** Id of a part. `key` distinguishes repeated parts and may be any string, whitespace would break id references. */
export const partId = (ctx: { id: string }, part: string, key?: string): string =>
  key === undefined ? `${ctx.id}-${part}` : `${ctx.id}-${part}-${encodeURIComponent(key)}`;

/** Attributes that wire parts together or reflect state. Overriding them would silently break the primitive. */
const ownedAttributes = [
  'id',
  'popover',
  'command',
  'commandfor',
  'interestfor',
  'hidden',
  'focusgroupstart',
  'aria-selected',
  'aria-expanded',
  'aria-invalid',
  'aria-activedescendant',
  'data-active',
  'value',
  'aria-controls',
];

/**
 * Attributes that are lists. They are merged, so that an element can be a part of several primitives, e.g. an input of
 * a field and a combobox.
 */
const listAttributes = ['data-part', 'aria-describedby'];

const mergeLists = (first: unknown, second: unknown) =>
  [...new Set(`${first ?? ''} ${second ?? ''}`.split(/\s+/))].filter(Boolean).join(' ');

/** Lists among the default attributes, appended to the ones of the consumer. Keeps lists that are complete as is. */
export const mergeListAttributes = (defaults: Attributes, consumer: Record<string, unknown>): Attributes =>
  Object.fromEntries(
    listAttributes.filter(name => name in defaults).map(name => [name, mergeLists(consumer[name], defaults[name])]),
  );

/** Name of the part an element is in a primitive. */
export const getPartName = (definition: AnyPrimitive, element: HTMLElement): string | undefined =>
  element.dataset.part
    ?.split(/\s+/)
    .find(token => token.startsWith(`${definition.name}-`))
    ?.slice(definition.name.length + 1);

/** Selects all parts of a primitive. */
export const getPartsSelector = (definition: AnyPrimitive): string =>
  `:is([data-part^='${definition.name}-'], [data-part*=' ${definition.name}-'])`;

export interface RenderedPart {
  /** Attributes that consumer attributes may override. */
  defaults: Attributes;
  /** Attributes that take precedence over the consumer's. Undefined ones have to be removed. */
  owned: Attributes;
  style: Style;
  /** Content, unless the consumer provides some. */
  text?: string;
}

/** Computes the markup of a part. Pure, safe to call during server and concurrent rendering. */
export function renderPart<D extends AnyPrimitive>(
  definition: D,
  part: PartName<D>,
  ctx: RenderContext<OptionsOf<D>, StateOf<D>>,
  props: object,
): RenderedPart {
  const { attrs, style, text } = definition.parts[part];
  const rendered: RenderedPart = {
    defaults: { 'data-part': `${definition.name}-${part}` },
    owned: {},
    style: style?.(ctx) ?? {},
    text: text?.(ctx, props),
  };

  for (const [name, value] of Object.entries(attrs(ctx, props))) {
    if (ownedAttributes.includes(name)) {
      rendered.owned[name] = value;
    } else if (value !== undefined) {
      rendered.defaults[name] = value;
    }
  }

  return rendered;
}

export interface PrimitiveInstance<D extends AnyPrimitive> {
  getState(): StateOf<D>;
  subscribe(listener: () => void): () => void;
  setOptions(options: OptionsOf<D>): void;
  /** Attaches the behavior of a part to an element. Returns a cleanup function. */
  bind(part: PartName<D>, element: HTMLElement, getProps: () => object): () => void;
  /** To be called after a part was rendered. */
  update(part: PartName<D>, element: HTMLElement, props: object): void;
  /** Marks the instance as being in the document, to be called after the initial parts are bound. */
  connect(): () => void;
}

/** Creates the live counterpart of `renderPart`: state, listeners and imperative synchronization. */
export function createInstance<D extends AnyPrimitive>(
  definition: D,
  id: string,
  initialOptions: OptionsOf<D>,
  { mirrored = false }: { mirrored?: boolean } = {},
): PrimitiveInstance<D> {
  type Context = InstanceContext<OptionsOf<D>, StateOf<D>>;

  let options = initialOptions;
  let state: StateOf<D> = definition.state(options);
  let connected = false;
  const listeners = new Set<() => void>();
  const bound = new Map<HTMLElement, string>();
  const cleanups = new Map<HTMLElement, () => void>();

  const ctx: Context = {
    id,
    mirrored,
    get options() {
      return options;
    },
    get state() {
      return state;
    },
    setState(next) {
      state = next;
      listeners.forEach(listener => listener());
    },
    elements: part =>
      [...bound]
        .filter(([, boundPart]) => boundPart === part)
        .map(([element]) => element)
        // eslint-disable-next-line no-bitwise -- bit mask, 4 is Node.DOCUMENT_POSITION_FOLLOWING
        .sort((a, b) => (a.compareDocumentPosition(b) & 4 ? -1 : 1)),
  };

  const mount = (element: HTMLElement, part: string) => {
    const cleanup = definition.parts[part].mount?.(element, ctx);
    if (cleanup) {
      cleanups.set(element, cleanup);
    }
  };
  const unmount = (element: HTMLElement) => {
    cleanups.get(element)?.();
    cleanups.delete(element);
  };

  return {
    getState: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    setOptions(next) {
      const previous = options;
      options = next;
      if (connected) {
        definition.update?.(ctx, previous);
      }
    },
    bind(part, element, getProps) {
      const { on = {} } = definition.parts[part];
      const partListeners = Object.entries(on).map(
        ([type, handler]) => [type, (event: Event) => handler(event, ctx, getProps())] as const,
      );

      bound.set(element, part);
      partListeners.forEach(([type, listener]) => element.addEventListener(type, listener));
      if (connected) {
        mount(element, part);
      }

      return () => {
        // Not an `AbortSignal`, which makes unmounting several times slower.
        partListeners.forEach(([type, listener]) => element.removeEventListener(type, listener));
        unmount(element);
        bound.delete(element);
      };
    },
    update: (part, element, props) => definition.parts[part].update?.(element, ctx, props),
    connect() {
      connected = true;
      bound.forEach((part, element) => mount(element, part));
      return () => {
        connected = false;
        bound.forEach((_part, element) => unmount(element));
      };
    },
  };
}
