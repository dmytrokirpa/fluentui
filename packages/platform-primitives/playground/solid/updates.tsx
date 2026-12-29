/** @jsxImportSource @solidjs/web */
import { render, type JSX } from '@solidjs/web';
import { createSignal, flush, For, Show } from 'solid-js';
import {
  Combobox,
  ComboboxInput,
  ComboboxListbox,
  ComboboxOption,
  ComboboxSurface,
  createParts,
} from '../../src/solid/index';
import { ready } from '../ready';
import { counter, type UpdateProps } from '../updates';

const { Root: Counter, Button: CounterButton } = createParts(counter);

/** Uses a prop that depends on state. */
const Row = (props: JSX.HTMLAttributes<HTMLDivElement>) => (
  <div {...props}>
    {props.children}
    {props['aria-selected'] === 'true' && ' (selected)'}
  </div>
);

window.log = [];
const [props, setProps] = createSignal<UpdateProps>({});

const App = () => (
  <main>
    <Combobox value={props().value} defaultValue="a">
      <ComboboxInput aria-label="Plain" title={props().title} />
      <ComboboxSurface>
        <ComboboxListbox aria-label="Plain options">
          <For each={['a', 'b', 'c', ...(props().extra ? ['cc'] : [])]}>
            {option => (
              <ComboboxOption
                value={option}
                title={props().title}
                {...(props().role ? { role: props().role as 'option' } : {})}
              >
                {option}
              </ComboboxOption>
            )}
          </For>
        </ComboboxListbox>
      </ComboboxSurface>
    </Combobox>

    <Combobox defaultValue="x">
      <ComboboxInput aria-label="Custom" />
      <ComboboxSurface>
        <ComboboxListbox aria-label="Custom options">
          <ComboboxOption as={Row} value="x">
            x
          </ComboboxOption>
          <ComboboxOption as={Row} value="y">
            y
          </ComboboxOption>
        </ComboboxListbox>
      </ComboboxSurface>
    </Combobox>

    <Show when={!props().hideCounter}>
      <Counter>
        <CounterButton />
      </Counter>
    </Show>
  </main>
);

render(() => <App />, document.getElementById('root')!);
window.update = next => {
  setProps(next);
  flush();
};
ready();
