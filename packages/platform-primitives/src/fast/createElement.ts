import { AttributeConfiguration, FASTElement, nullableNumberConverter } from '@microsoft/fast-element';
import {
  createInstance,
  getPartName,
  getPartsSelector,
  mergeListAttributes,
  renderPart,
  type AnyPrimitive,
  type OptionsOf,
  type PrimitiveInstance,
  type Style,
} from '@fluentui/platform-primitives-core-preview';

const toKebabCase = (name: string) => name.replace(/[A-Z]/g, letter => `-${letter.toLowerCase()}`);

/** `onOpenChange` -> `openchange` */
const toEventName = (option: string) => option.slice(2).toLowerCase();

interface PartRecord {
  name: string;
  /** Names of the attributes and style properties that were set by the primitive, as opposed to the author. */
  attributes: Set<string>;
  styles: Set<string>;
  /** Whether the author left the content to the primitive. */
  empty: boolean;
  dispose?: () => void;
}

let count = 0;

export type PrimitiveElement<D extends AnyPrimitive> = FASTElement &
  Omit<OptionsOf<D>, `on${string}` | `default${string}`>;

/**
 * Creates a FAST element for a primitive. It has no shadow root and enhances the native elements among its descendants
 * that are marked with `data-part="<primitive>-<part>"`. Because parts stay in the tree scope of their author, id
 * references keep working when it is used in the shadow template of another FAST element.
 *
 * Until the element is defined its parts are plain elements. Add `popover` to surfaces and `hidden` to unselected
 * panels to not show them before.
 *
 * Options are attributes and properties. Like for native elements, `open` and `value` reflect user interaction, which is
 * announced by `openchange` and `valuechange` events.
 */
export function createElement<D extends AnyPrimitive>(definition: D): new () => PrimitiveElement<D> {
  const optionNames = Object.keys(definition.options);
  const eventNames = optionNames.filter(name => definition.options[name] === 'event');
  // `open` and `value` are both the initial and the current value.
  const attributeNames = optionNames.filter(name => !eventNames.includes(name) && !name.startsWith('default'));

  class PrimitiveElementImplementation extends FASTElement {
    #instance?: PrimitiveInstance<D>;
    #id = '';
    #parts = new Map<HTMLElement, PartRecord>();
    #observer?: MutationObserver;
    #cleanups: (() => void)[] = [];

    public override connectedCallback(): void {
      super.connectedCallback();

      this.#id ||= this.id || `${definition.name}-${++count}`;
      const instance = createInstance(definition, this.#id, this.#options(), { mirrored: true });
      this.#instance = instance;

      // Children may not be parsed yet, the observer picks them up.
      const Observer = this.ownerDocument.defaultView!.MutationObserver;
      this.#observer = new Observer(() => this.#syncParts());
      this.#observer.observe(this, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['data-part', 'data-value', 'data-match'],
      });

      this.#cleanups = [instance.subscribe(() => this.#renderParts())];
      this.#syncParts();
      this.#cleanups.push(instance.connect());
    }

    public override disconnectedCallback(): void {
      super.disconnectedCallback();
      this.#observer?.disconnect();
      this.#cleanups.forEach(cleanup => cleanup());
      this.#parts.forEach(part => part.dispose?.());
      this.#parts.clear();
      this.#instance = undefined;
    }

    /** Called by FAST when any of the attributes changed, see below. */
    public optionChanged(): void {
      if (this.#instance) {
        this.#instance.setOptions(this.#options());
        this.#renderParts();
      }
    }

    #options(): OptionsOf<D> {
      const options: Record<string, unknown> = {};
      for (const name of attributeNames) {
        // Removed attributes are `null`.
        options[name] = this[name as keyof this] ?? undefined;
      }
      for (const name of eventNames) {
        options[name] = (_event: Event, data: object) => {
          Object.assign(this, data);
          this.$emit(toEventName(name), data);
        };
      }
      return options as OptionsOf<D>;
    }

    #syncParts() {
      const elements = new Set(
        [...this.querySelectorAll<HTMLElement>(getPartsSelector(definition))].filter(
          element => element.closest(this.localName) === this,
        ),
      );

      for (const [element, part] of this.#parts) {
        if (!elements.has(element) || getPartName(definition, element) !== part.name) {
          part.dispose?.();
          this.#parts.delete(element);
        }
      }

      for (const element of elements) {
        const name = getPartName(definition, element)!;
        if (!this.#parts.has(element) && name in definition.parts) {
          const part: PartRecord = {
            name,
            attributes: new Set(),
            styles: new Set(),
            empty: !element.textContent!.trim(),
          };
          this.#parts.set(element, part);
          this.#renderPart(element, part);
          part.dispose = this.#instance!.bind(name, element, () => this.#partProps(element));
        }
      }

      this.#renderParts();
    }

    #partProps(element: HTMLElement) {
      return { value: element.dataset.value, match: element.dataset.match };
    }

    #renderParts() {
      this.#parts.forEach((part, element) => this.#renderPart(element, part));
    }

    #renderPart(element: HTMLElement, part: PartRecord) {
      const context = { id: this.#id, options: this.#options(), state: this.#instance!.getState() };
      const {
        defaults,
        owned,
        style,
        text: content = '',
      } = renderPart(definition, part.name, context, this.#partProps(element));

      const authored = Object.fromEntries(Array.from(element.attributes, ({ name, value }) => [name, value]));
      const next = { ...defaults, ...owned };
      for (const name of part.attributes) {
        // Attributes that no longer apply, e.g. because an option was unset.
        next[name] ??= undefined;
      }
      for (const [name, value] of Object.entries(next)) {
        if (!(name in owned) && !part.attributes.has(name) && element.hasAttribute(name)) {
          continue; // Set by the author.
        }
        if (value === undefined) {
          element.removeAttribute(name);
          part.attributes.delete(name);
        } else {
          const text = value === true ? '' : String(value);
          if (element.getAttribute(name) !== text) {
            element.setAttribute(name, text);
          }
          part.attributes.add(name);
        }
      }
      for (const [name, value] of Object.entries(mergeListAttributes(defaults, authored))) {
        if (element.getAttribute(name) !== value) {
          element.setAttribute(name, String(value));
        }
      }
      if (definition.parts[part.name].text && part.empty && element.textContent !== content) {
        element.textContent = content;
      }
      this.#renderStyle(element, part.styles, style);
    }

    #renderStyle(element: HTMLElement, owned: Set<string>, style: Style) {
      for (const name of owned) {
        if (!(name in style)) {
          element.style.removeProperty(name);
          owned.delete(name);
        }
      }
      for (const [name, value] of Object.entries(style)) {
        if (owned.has(name) || !element.style.getPropertyValue(name)) {
          element.style.setProperty(name, value);
          owned.add(name);
        }
      }
    }
  }

  for (const name of attributeNames) {
    // What the `@attr` decorator does.
    AttributeConfiguration.locate(PrimitiveElementImplementation).push({
      property: name,
      attribute: toKebabCase(name),
      ...(definition.options[name] === 'boolean' && { mode: 'boolean' }),
      ...(definition.options[name] === 'number' && { converter: nullableNumberConverter }),
    });
    // FAST looks up `<property>Changed` methods by name.
    Object.defineProperty(PrimitiveElementImplementation.prototype, `${name}Changed`, {
      value: PrimitiveElementImplementation.prototype.optionChanged,
    });
  }

  return PrimitiveElementImplementation as unknown as new () => PrimitiveElement<D>;
}

/** Registers an element created by `createElement`. */
export async function defineElement(
  type: new () => FASTElement,
  options: { name: string; registry?: CustomElementRegistry },
): Promise<void> {
  // By default FAST attaches a shadow root, which would hide the parts.
  await FASTElement.define(type, { ...options, shadowOptions: null });
}
