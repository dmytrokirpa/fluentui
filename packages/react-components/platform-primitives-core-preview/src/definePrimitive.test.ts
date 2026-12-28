import { createInstance, definePrimitive } from './definePrimitive';

const createExample = () => {
  const onClick = jest.fn();
  const onKeyDown = jest.fn();
  const example = definePrimitive<{}>()({
    name: 'example',
    options: {},
    state: () => ({}),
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
});
