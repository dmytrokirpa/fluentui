import { definePrimitive } from '@fluentui/platform-primitives-core-preview';

/** Props of the page that tests how parts are updated, set by `window.update`. */
export interface UpdateProps {
  value?: string;
  title?: string;
  role?: string;
  /** Adds an option. */
  extra?: boolean;
  /** Text typed while the update is committed. */
  typeInCommit?: string;
  hideCounter?: boolean;
}

declare global {
  interface Window {
    update(props: UpdateProps): void;
    /** What happened, in order. */
    log: string[];
  }
}

export function type(text: string): void {
  const input = document.querySelector<HTMLInputElement>('[data-part="combobox-input"]')!;
  input.value = text;
  input.dispatchEvent(new InputEvent('input', { bubbles: true }));
}

/** Has everything the primitives of the package don't use at once: text and `update` that depend on state. */
export const counter = definePrimitive<{}, { count: number }>()({
  name: 'counter',
  options: {},
  state: () => ({ count: 0 }),
  parts: {
    button: {
      tag: 'button',
      attrs: ({ state }) => ({ type: 'button', 'data-count': state.count, title: `${state.count}` }),
      text: ({ state }) => `Count ${state.count}`,
      on: { click: (_event, ctx) => ctx.setState({ count: ctx.state.count + 1 }) },
      mount: () => {
        window.log.push('mount');
        return () => window.log.push('unmount');
      },
    },
  },
});
