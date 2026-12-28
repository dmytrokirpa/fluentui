import { createInstance, definePrimitive } from './definePrimitive';

const createExample = () => {
  const onClick = jest.fn();
  const onKeyDown = jest.fn();
  const example = definePrimitive<{}>()({
    name: 'example',
    options: {},
    parts: {
      trigger: {
        tag: 'button',
        attrs: () => ({}),
        on: {
          click: (_event, _ctx, props) => onClick(props),
          keydown: (_event, _ctx, props) => onKeyDown(props),
        },
      },
    },
  });
  return { instance: createInstance(example, 'id', {}), onClick, onKeyDown };
};

describe('createInstance', () => {
  it('calls the handlers of a bound part with its current props', () => {
    const { instance, onClick, onKeyDown } = createExample();
    const element = document.createElement('button');
    let props = { value: 1 };
    instance.bind('trigger', element, () => props);

    element.click();
    props = { value: 2 };
    element.dispatchEvent(new KeyboardEvent('keydown'));

    expect(onClick.mock.calls).toEqual([[{ value: 1 }]]);
    expect(onKeyDown.mock.calls).toEqual([[{ value: 2 }]]);
  });

  it('removes all listeners of an unbound part, and only those', () => {
    const { instance, onClick, onKeyDown } = createExample();
    const [first, second] = [document.createElement('button'), document.createElement('button')];
    const unbindFirst = instance.bind('trigger', first, () => ({ name: 'first' }));
    instance.bind('trigger', second, () => ({ name: 'second' }));

    unbindFirst();
    [first, second].forEach(element => {
      element.click();
      element.dispatchEvent(new KeyboardEvent('keydown'));
    });

    expect(onClick.mock.calls).toEqual([[{ name: 'second' }]]);
    expect(onKeyDown.mock.calls).toEqual([[{ name: 'second' }]]);
  });
  it('has an empty state if the definition has none', () => {
    expect(createExample().instance.getState()).toEqual({});
  });

  it('notifies subscribers, also without its receiver, until they unsubscribe', () => {
    let count = 0;
    const counter = definePrimitive<{}, { count: number }>()({
      name: 'counter',
      options: {},
      state: () => ({ count: 0 }),
      parts: {
        button: { tag: 'button', attrs: () => ({}), on: { click: (_event, ctx) => ctx.setState({ count: ++count }) } },
      },
    });
    const { bind, subscribe, getState } = (() => {
      const instance = createInstance(counter, 'id', {});
      return { bind: instance.bind.bind(instance), subscribe: instance.subscribe, getState: instance.getState };
    })();
    const element = document.createElement('button');
    bind('button', element, () => ({}));
    const listener = jest.fn();
    const unsubscribe = subscribe(listener);

    element.click();
    expect(getState()).toEqual({ count: 1 });
    unsubscribe();
    element.click();

    expect(getState()).toEqual({ count: 2 });
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('returns elements in document order, no matter when and where they were added', () => {
    let read = (): string[] => [];
    const list = definePrimitive<{}>()({
      name: 'list',
      options: {},
      parts: {
        item: {
          tag: 'div',
          attrs: () => ({}),
          mount: (_element, ctx) => {
            read = () => ctx.elements('item').map(({ id }) => id);
          },
        },
      },
    });
    const root = document.createElement('div');
    root.innerHTML = '<i id="a"></i><i id="b"></i><section><i id="c"></i><hr><i id="d"></i></section><i id="e"></i>';
    const instance = createInstance(list, 'id', {});
    ['d', 'a', 'e', 'c', 'b'].forEach(id =>
      instance.bind('item', root.querySelector<HTMLElement>(`#${id}`)!, () => ({})),
    );
    instance.connect();
    expect(read()).toEqual(['a', 'b', 'c', 'd', 'e']);

    // A framework that reorders a list does not bind its elements again.
    root.append(root.querySelector('#a')!);
    expect(read()).toEqual(['b', 'c', 'd', 'e', 'a']);
  });
});
