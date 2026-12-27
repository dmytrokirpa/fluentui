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
  'aria-activedescendant',
  'data-active',
  'value',
  'aria-controls',
];

export interface RenderedPart {
  /** Attributes that consumer attributes may override. */
  defaults: Attributes;
  /** Attributes that take precedence over the consumer's. Undefined ones have to be removed. */
  owned: Attributes;
  style: Style;
}

/** Computes the markup of a part. Pure, safe to call during server and concurrent rendering. */
export function renderPart<D extends AnyPrimitive>(
  definition: D,
  part: PartName<D>,
  ctx: RenderContext<OptionsOf<D>, StateOf<D>>,
  props: object,
): RenderedPart {
  const { attrs, style } = definition.parts[part];
  const rendered: RenderedPart = {
    defaults: { 'data-part': `${definition.name}-${part}` },
    owned: {},
    style: style?.(ctx) ?? {},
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
      const controller = new AbortController();

      bound.set(element, part);
      for (const [type, handler] of Object.entries(on)) {
        element.addEventListener(type, event => handler(event, ctx, getProps()), { signal: controller.signal });
      }
      if (connected) {
        mount(element, part);
      }

      return () => {
        controller.abort();
        unmount(element);
        bound.delete(element);
      };
    },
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
