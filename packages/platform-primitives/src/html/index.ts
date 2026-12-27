import { createInstance, menu, renderPart, tabs, type AnyPrimitive, type PrimitiveInstance } from '../core/index';

type Root = Document | ShadowRoot;

interface Enhancement {
  definition: AnyPrimitive;
  /** Part that identifies an instance. Other parts are inside of it, or related to it by id references. */
  root: string;
  /** Reads the options from the markup. */
  options(root: HTMLElement, render: (previous: object, next: object) => void): object;
}

const selectedTab = (list: HTMLElement) =>
  list.querySelector('[aria-selected="true"]')?.getAttribute('aria-controls') ?? undefined;

/** The other primitives consist of nothing but attributes. */
const enhancements: Enhancement[] = [
  { definition: menu, root: 'surface', options: () => ({}) },
  {
    definition: tabs,
    root: 'list',
    options(list, render) {
      const options = { value: selectedTab(list), activation: list.dataset.activation };
      return {
        ...options,
        onValueChange(_event: Event, detail: { value: string }) {
          render(options, { ...options, ...detail });
          const { CustomEvent } = list.ownerDocument.defaultView!;
          list.dispatchEvent(new CustomEvent('valuechange', { bubbles: true, detail }));
        },
      };
    },
  },
];

/** A tab and its panel are associated by the id of the panel. */
const partProps = (element: HTMLElement) => ({ value: element.getAttribute('aria-controls') ?? element.id });

function enhance({ definition, root: rootPart, options }: Enhancement, tree: Root, signal: AbortSignal) {
  const partSelector = `[data-part^='${definition.name}-']`;
  const rootSelector = `[data-part='${definition.name}-${rootPart}']`;
  const partName = (element: HTMLElement) => element.dataset.part!.slice(definition.name.length + 1);

  const instances = new WeakMap<HTMLElement, PrimitiveInstance<AnyPrimitive>>();
  const bound = new WeakMap<HTMLElement, Map<HTMLElement, () => void>>();

  /** An explicit reference wins, e.g. for the trigger of a surface that is nested in another one. */
  const findRoot = (part: HTMLElement): HTMLElement | null => {
    const reference = part.getAttribute('commandfor');
    return reference ? tree.querySelector(`${rootSelector}#${CSS.escape(reference)}`) : part.closest(rootSelector);
  };

  const findParts = (root: HTMLElement) => {
    const candidates = [
      root,
      ...root.querySelectorAll<HTMLElement>(partSelector),
      ...tree.querySelectorAll<HTMLElement>(`${partSelector}[commandfor='${CSS.escape(root.id)}']`),
    ];
    const related = candidates.filter(part => part === root || findRoot(part) === root);
    const controlled = related.map(part => tree.getElementById(part.getAttribute('aria-controls') ?? ''));
    return new Set([...related, ...controlled.filter(part => part?.matches(partSelector))] as HTMLElement[]);
  };

  /** Only writes attributes that depend on the change, everything else belongs to the author. */
  const render = (root: HTMLElement, previousOptions: object, nextOptions: object) => {
    for (const element of findParts(root)) {
      const [previous, next] = [previousOptions, nextOptions].map(
        current =>
          renderPart(definition, partName(element), { id: '', options: current, state: {} }, partProps(element)).owned,
      );
      for (const [name, value] of Object.entries(next)) {
        if (value === undefined) {
          element.removeAttribute(name);
        } else if (value !== previous[name]) {
          element.setAttribute(name, value === true ? '' : String(value));
        }
      }
    }
  };

  /** The document is the only state: read it again for every event, it may have been changed since. */
  const sync = (root: HTMLElement) => {
    const currentOptions = options(root, (previous, next) => render(root, previous, next));
    const instance = instances.get(root) ?? createInstance(definition, root.id, currentOptions);
    const parts = bound.get(root) ?? new Map<HTMLElement, () => void>();
    instances.set(root, instance);
    bound.set(root, parts);
    instance.setOptions(currentOptions);

    const elements = findParts(root);
    parts.forEach((dispose, element) => {
      if (!elements.has(element)) {
        dispose();
        parts.delete(element);
      }
    });
    elements.forEach(element => {
      if (!parts.has(element) && partName(element) in definition.parts) {
        const dispose = instance.bind(partName(element), element, () => partProps(element));
        signal.addEventListener('abort', dispose);
        parts.set(element, dispose);
      }
    });
  };

  // Listeners that are added while an event is captured are still called when it arrives at its target.
  const types = new Set(Object.values(definition.parts).flatMap(part => Object.keys(part.on ?? {})));
  for (const type of types) {
    const listener = ({ target }: Event) => {
      const part = 'closest' in target! ? (target as Element).closest<HTMLElement>(partSelector) : null;
      const root = part && findRoot(part);
      if (root) {
        sync(root);
      }
    };
    tree.addEventListener(type, listener, { capture: true, signal });
  }
}

/**
 * Adds the behavior that HTML does not provide to the menus and tabs in a document or shadow root, including ones that
 * are added later. Returns a function that removes it.
 */
export function install(root: Root): () => void {
  const controller = new AbortController();
  enhancements.forEach(enhancement => enhance(enhancement, root, controller.signal));
  return () => controller.abort();
}
