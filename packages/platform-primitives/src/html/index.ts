import {
  combobox,
  createInstance,
  field,
  getPartName,
  getPartsSelector,
  menu,
  radio,
  renderPart,
  tabs,
  type AnyPrimitive,
  type PrimitiveInstance,
} from '@fluentui/platform-primitives-core-preview';

type Root = Document | ShadowRoot;

interface Enhancement {
  definition: AnyPrimitive;
  /** Part that identifies an instance. Other parts are inside of it, or related to it by id references. */
  root: string;
  /** Reads the options from the markup. */
  options(root: HTMLElement): Record<string, unknown>;
}

const query = (root: HTMLElement, selector: string) => root.querySelector<HTMLElement>(selector) ?? undefined;
const isOptionSet = (value: string | undefined) => value !== undefined && value !== 'false';

/** The other primitives consist of nothing but attributes. */
const enhancements: Enhancement[] = [
  { definition: menu, root: 'surface', options: () => ({}) },
  {
    definition: tabs,
    root: 'list',
    options: list => ({
      value: query(list, '[aria-selected="true"]')?.getAttribute('aria-controls') ?? undefined,
      activation: list.dataset.activation,
    }),
  },
  {
    definition: combobox,
    root: 'control',
    options: control => ({
      value:
        query(control, '[data-part~="combobox-field"]')?.getAttribute('value') ??
        query(control, '[aria-selected="true"]')?.dataset.value,
      filter: control.dataset.filter,
      freeform: isOptionSet(control.dataset.freeform),
    }),
  },
  { definition: field, root: 'container', options: container => ({ error: container.dataset.error }) },
  {
    definition: radio,
    root: 'group',
    options: group => ({
      error: group.dataset.error,
      value: query(group, ':checked')?.getAttribute('value') ?? '',
      defaultValue: query(group, '[checked]')?.getAttribute('value') ?? '',
    }),
  },
];

/** A tab and its panel are associated by the id of the panel. */
const partProps = (element: HTMLElement) => ({
  value: element.dataset.value ?? element.getAttribute('aria-controls') ?? element.id,
  match: element.dataset.match,
});

interface Group {
  instance: PrimitiveInstance<AnyPrimitive>;
  /** What the markup reflects. */
  rendered: { options: Record<string, unknown>; state: object };
  parts: Map<HTMLElement, () => void>;
}

let count = 0;

function enhance({ definition, root: rootPart, options: readOptions }: Enhancement, tree: Root, signal: AbortSignal) {
  const partSelector = getPartsSelector(definition);
  const rootSelector = `[data-part~='${definition.name}-${rootPart}']`;
  const partName = (element: HTMLElement) => getPartName(definition, element)!;

  const groups = new WeakMap<HTMLElement, Group>();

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
  const render = (root: HTMLElement, group: Group, change: Partial<Group['rendered']>) => {
    const contexts = [group.rendered, { ...group.rendered, ...change }];
    group.rendered = contexts[1];

    for (const element of findParts(root)) {
      const [previous, next] = contexts.map(context =>
        renderPart(definition, partName(element), { id: '', ...context }, partProps(element)),
      );
      for (const [name, value] of Object.entries(next.owned)) {
        if (value === previous.owned[name]) {
          continue;
        }
        if (value === undefined) {
          element.removeAttribute(name);
        } else {
          element.setAttribute(name, value === true ? '' : String(value));
        }
      }
      if (next.text !== previous.text && element.textContent!.trim() === (previous.text ?? '')) {
        element.textContent = next.text ?? '';
      }
    }
  };

  const createGroup = (root: HTMLElement): Group => {
    const options = {
      ...readOptions(root),
      onValueChange(_event: Event, detail: { value: string }) {
        render(root, group, { options: { ...group.rendered.options, ...detail } });
        instance.setOptions(group.rendered.options);
        const { CustomEvent } = root.ownerDocument.defaultView!;
        root.dispatchEvent(new CustomEvent('valuechange', { bubbles: true, detail }));
      },
    };
    const instance = createInstance(definition, root.id || `${definition.name}-${++count}`, options, {
      mirrored: true,
    });
    const group: Group = { instance, rendered: { options, state: instance.getState() }, parts: new Map() };
    signal.addEventListener(
      'abort',
      instance.subscribe(() => render(root, group, { state: instance.getState() })),
    );
    signal.addEventListener('abort', instance.connect());
    groups.set(root, group);
    return group;
  };

  /** The document is the source of truth: read it again for every event, it may have been changed since. */
  const sync = (root: HTMLElement) => {
    const group = groups.get(root) ?? createGroup(root);
    const { instance, parts } = group;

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

    group.rendered = { ...group.rendered, options: { ...group.rendered.options, ...readOptions(root) } };
    instance.setOptions(group.rendered.options);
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
 * Adds the behavior that HTML does not provide to the menus, tabs, comboboxes and form fields in a document or shadow
 * root, including ones that are added later. Returns a function that removes it.
 */
export function install(root: Root): () => void {
  const controller = new AbortController();
  enhancements.forEach(enhancement => enhance(enhancement, root, controller.signal));
  return () => controller.abort();
}
