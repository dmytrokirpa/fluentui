import {
  isOwnedAttribute,
  type AnyPrimitive,
  type Attributes,
  type PrimitiveInstance,
} from '@fluentui/platform-primitives-core-preview';
import type * as React from 'react';

export type Props = Record<string, unknown>;

/** What a primitive contributes to a part. */
export interface Snapshot {
  attributes: Attributes;
  /** Props that the consumer may override. */
  defaults: Props;
  /** Props that take precedence over the consumer's. */
  owned: Props;
  style?: Props;
  text?: string;
}

/** A render of a part that is in the document. */
export interface CommittedPart {
  /** State it was rendered with. */
  state: unknown;
  snapshot: Snapshot;
  /** Computes the snapshot for the current state. */
  readSnapshot: () => Snapshot;
  /** Props passed by the consumer. */
  props: Props;
  /** Props passed to React. */
  rendered: Props;
  /** Whether React renders an element, as opposed to a component that may use the props itself. */
  isElement: boolean;
  rerender: () => void;
}

/** Compares two objects by their values, except for names that are ignored. */
export const isShallowEqual = (a: Props = {}, b: Props = {}, isIgnored?: (name: string) => boolean): boolean => {
  for (const name of Object.keys(a)) {
    if (a[name] !== b[name] && !isIgnored?.(name)) {
      return false;
    }
  }
  return Object.keys(b).every(name => name in a || isIgnored?.(name));
};

/** Attributes with the same name in React, that hold neither content nor the state of a form control. */
const canWriteAttribute = (name: string) => name === 'hidden' || name.startsWith('aria-') || name.startsWith('data-');

/** Has the same result as React for attributes that can be written. */
const writeAttribute = (element: HTMLElement, name: string, value: unknown) => {
  const isRemoved = name === 'hidden' ? !value : value === undefined || value === null;
  const next = name === 'hidden' ? '' : `${value}`;
  if (isRemoved) {
    element.removeAttribute(name);
  } else if (element.getAttribute(name) !== next) {
    element.setAttribute(name, next);
  }
};

/**
 * Connects the element of a part to the primitive.
 *
 * State only affects attributes, with few exceptions. These are written to the element instead of rendering the part,
 * e.g. for each option of a combobox when the active one changes.
 */
export class PartHandle {
  private element: HTMLElement | null = null;
  private unbind?: () => void;
  private unsubscribe?: () => void;
  private isDetached = false;

  private partProps: Props = {};
  private committed?: CommittedPart;
  /** Attributes written since the last commit, which React does not know about. */
  private written?: Set<string>;

  constructor(
    public readonly instance: PrimitiveInstance<AnyPrimitive>,
    private readonly definition: AnyPrimitive,
    private readonly part: string,
  ) {}

  /** Ref callback for the element. */
  public attach = (element: HTMLElement | null): void => (element ? this._bind(element) : this._release());

  /** Ref callback that also sets the ref of the consumer. Returns a cleanup, so it is not called with `null`. */
  public attachWith(ref: React.ForwardedRef<HTMLElement>, element: HTMLElement): () => void {
    this._bind(element);
    const cleanup: unknown = typeof ref === 'function' ? ref(element) : undefined;
    if (ref && typeof ref !== 'function') {
      ref.current = element;
    }

    return () => {
      if (typeof cleanup === 'function') {
        cleanup();
      } else if (typeof ref === 'function') {
        ref(null);
      } else if (ref) {
        ref.current = null;
      }
      // Consumers may pass a new ref with every render, which must not mount the part again.
      this.isDetached = true;
      queueMicrotask(() => this.isDetached && this._release());
    };
  }

  /** To be called after each render, once the document is up-to-date. */
  public update(partProps: Props): void {
    if (!this.element) {
      throw new Error(`The component rendered as "${this.definition.name}.${this.part}" has to forward its ref.`);
    }
    this.partProps = partProps;
    this.instance.update(this.part, this.element, partProps);
  }

  /** To be called in the commit of each render, if the primitive has state. */
  public commit(committed: CommittedPart): void {
    this.committed = committed;

    // React compares with its last render, not with the element, and may have skipped what was changed in between.
    if (this.written && this.element) {
      for (const name of this.written) {
        writeAttribute(this.element, name, committed.rendered[name]);
      }
    }
    this.written = undefined;

    if (committed.state !== this.instance.getState()) {
      this._onStateChange();
    }
  }

  private _bind(element: HTMLElement) {
    this.isDetached = false;
    if (element === this.element) {
      return;
    }
    this._release();
    this.element = element;
    this.unbind = this.instance.bind(this.part, element, () => this.partProps);
    if (this.definition.state) {
      this.unsubscribe = this.instance.subscribe(this._onStateChange);
    }
  }

  private _release() {
    this.unsubscribe?.();
    this.unbind?.();
    this.unsubscribe = this.unbind = undefined;
    this.element = null;
  }

  private _onStateChange = () => {
    const { committed, element } = this;
    if (!committed || !element) {
      return;
    }

    const previous = committed.snapshot;
    const next = committed.readSnapshot();
    committed.state = this.instance.getState();
    committed.snapshot = next;

    let needsRender = next.text !== previous.text || !isShallowEqual(next.style, previous.style);
    for (const name in { ...previous.attributes, ...next.attributes }) {
      if (next.attributes[name] !== previous.attributes[name] && !this._write(committed, element, name)) {
        needsRender = true;
      }
    }

    if (needsRender) {
      committed.rerender();
    } else {
      this.instance.update(this.part, element, this.partProps);
    }
  };

  /** Returns whether the element is up-to-date, otherwise the part has to be rendered. */
  private _write({ snapshot, props, isElement }: CommittedPart, element: HTMLElement, name: string): boolean {
    if (!isElement || !canWriteAttribute(name)) {
      return false;
    }
    if (name in props && !isOwnedAttribute(name)) {
      // Merged with the one of the consumer, others are replaced by it.
      return name !== 'aria-describedby';
    }
    writeAttribute(element, name, snapshot.attributes[name]);
    (this.written ??= new Set()).add(name);
    return true;
  }
}
