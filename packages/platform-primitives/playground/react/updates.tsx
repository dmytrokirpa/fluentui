import * as React from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import {
  Combobox,
  ComboboxInput,
  ComboboxListbox,
  ComboboxOption,
  ComboboxSurface,
  createParts,
} from '../../src/react/index';
import { ready } from '../ready';
import { counter, type, type UpdateProps } from '../updates';

const { Root: Counter, Button: CounterButton } = createParts(counter);

const TypeInCommit = ({ text }: { text?: string }) => {
  React.useLayoutEffect(() => {
    if (text !== undefined) {
      type(text);
    }
  }, [text]);
  return null;
};

/** Uses a prop that depends on state. */
const Row = ({ children, ...props }: React.ComponentProps<'div'>) => (
  <div {...props}>
    {children}
    {props['aria-selected'] === 'true' && ' (selected)'}
  </div>
);

const App = ({ value, title, role, extra, typeInCommit, hideCounter }: UpdateProps) => (
  <main>
    <React.Profiler id="combobox" onRender={() => window.log.push('render')}>
      <Combobox value={value} defaultValue="a">
        <TypeInCommit text={typeInCommit} />
        <ComboboxInput aria-label="Plain" title={title} />
        <ComboboxSurface>
          <ComboboxListbox aria-label="Plain options">
            {['a', 'b', 'c', ...(extra ? ['cc'] : [])].map(option => (
              <ComboboxOption key={option} value={option} title={title} {...(role && { role })}>
                {option}
              </ComboboxOption>
            ))}
          </ComboboxListbox>
        </ComboboxSurface>
      </Combobox>
    </React.Profiler>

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

    {!hideCounter && (
      <Counter>
        <CounterButton ref={element => void window.log.push(element ? 'ref' : 'ref null')} />
      </Counter>
    )}
  </main>
);

window.log = [];
const root = createRoot(document.getElementById('root')!);
window.update = props => flushSync(() => root.render(<App {...props} />));
window.update({});
ready();
