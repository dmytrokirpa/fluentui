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
const ownedAttributes = new Set([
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
]);

/** Whether an attribute of a part takes precedence over the one of the consumer. */
export const isOwnedAttribute = (name: string): boolean => ownedAttributes.has(name);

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
    if (isOwnedAttribute(name)) {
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

/**
 * Elements are nearly always in order already. Comparing siblings first matters in long lists, `compareDocumentPosition`
 * walks through all of them.
 */
const compareDocumentOrder = (a: HTMLElement, b: HTMLElement) => {
  if (a.nextElementSibling === b) {
    return -1;
  }
  if (b.nextElementSibling === a) {
    return 1;
  }
  // eslint-disable-next-line no-bitwise -- bit mask, 4 is Node.DOCUMENT_POSITION_FOLLOWING
  return a.compareDocumentPosition(b) & 4 ? -1 : 1;
};

type PartProps = Parameters<AnyPrimitive['parts'][string]['attrs']>[1];
type Handlers = NonNullable<AnyPrimitive['parts'][string]['on']>;

/** Listeners of an element. A single object, because pages have many parts. */
class PartListeners {
  constructor(
    private readonly handlers: Handlers,
    private readonly element: HTMLElement,
    private readonly ctx: Instance,
    private readonly getProps: () => PartProps,
  ) {
    for (const type of Object.keys(handlers)) {
      element.addEventListener(type, this);
    }
  }

  public handleEvent(event: Event) {
    this.handlers[event.type](event, this.ctx, this.getProps());
  }

  /** Not an `AbortSignal`, which makes unmounting several times slower. */
  public remove() {
    for (const type of Object.keys(this.handlers)) {
      this.element.removeEventListener(type, this);
    }
  }
}

const noState = {};

/** Also the context of event handlers. A class, so that instances share their methods. */
class Instance
  implements PrimitiveInstance<AnyPrimitive>, InstanceContext<OptionsOf<AnyPrimitive>, StateOf<AnyPrimitive>>
{
  public state: StateOf<AnyPrimitive>;

  private connected = false;
  private readonly bound = new Map<HTMLElement, string>();
  private listeners?: Set<() => void>;
  private cleanups?: Map<HTMLElement, () => void>;

  constructor(
    private readonly definition: AnyPrimitive,
    public readonly id: string,
    public options: OptionsOf<AnyPrimitive>,
    public readonly mirrored: boolean,
  ) {
    this.state = definition.state ? definition.state(options) : noState;
  }

  public getState = () => this.state;

  public subscribe = (listener: () => void) => {
    const listeners = (this.listeners ??= new Set());
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  };

  public setState(next: StateOf<AnyPrimitive>) {
    this.state = next;
    this.listeners?.forEach(listener => listener());
  }

  public setOptions(next: OptionsOf<AnyPrimitive>) {
    const previous = this.options;
    this.options = next;
    if (this.connected) {
      this.definition.update?.(this, previous);
    }
  }

  public elements(part: string) {
    const elements: HTMLElement[] = [];
    this.bound.forEach((boundPart, element) => {
      if (boundPart === part) {
        elements.push(element);
      }
    });
    return elements.sort(compareDocumentOrder);
  }

  public bind(part: string, element: HTMLElement, getProps: () => PartProps) {
    const { on } = this.definition.parts[part];
    const listeners = on && new PartListeners(on, element, this, getProps);

    this.bound.set(element, part);
    if (this.connected) {
      this._mount(element, part);
    }

    return () => {
      listeners?.remove();
      this._unmount(element);
      this.bound.delete(element);
    };
  }

  public update(part: string, element: HTMLElement, props: PartProps) {
    this.definition.parts[part].update?.(element, this, props);
  }

  public connect() {
    this.connected = true;
    this.bound.forEach((part, element) => this._mount(element, part));
    return () => {
      this.connected = false;
      this.bound.forEach((_part, element) => this._unmount(element));
    };
  }

  private _mount(element: HTMLElement, part: string) {
    const cleanup = this.definition.parts[part].mount?.(element, this);
    if (cleanup) {
      (this.cleanups ??= new Map()).set(element, cleanup);
    }
  }

  private _unmount(element: HTMLElement) {
    this.cleanups?.get(element)?.();
    this.cleanups?.delete(element);
  }
}

/** Creates the live counterpart of `renderPart`: state, listeners and imperative synchronization. */
export function createInstance<D extends AnyPrimitive>(
  definition: D,
  id: string,
  initialOptions: OptionsOf<D>,
  { mirrored = false }: { mirrored?: boolean } = {},
): PrimitiveInstance<D> {
  return new Instance(
    definition,
    id,
    initialOptions,
    mirrored,
  ) as PrimitiveInstance<AnyPrimitive> as PrimitiveInstance<D>;
}
