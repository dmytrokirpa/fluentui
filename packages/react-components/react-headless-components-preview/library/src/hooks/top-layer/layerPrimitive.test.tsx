import * as React from 'react';
import { act, render, waitFor } from '@testing-library/react';
import { layerPrimitive } from './layerPrimitive';
import { useLayerPresence } from './useLayerPresence';
import { usePrimitive } from './usePrimitive';
import { isPopoverOpen } from './utils';
import type { LayerOptions } from './layerPrimitive';

type ExampleProps = Omit<LayerOptions, 'onOpenChange'> & {
  open: boolean;
  withTarget?: boolean;
  onOpenChange?: (open: boolean) => void;
};

const Example = ({ open, modal, withTarget, returnFocus = true, onOpenChange }: ExampleProps) => {
  const ref = React.useRef<HTMLDialogElement>(null);
  const targetRef = React.useRef<HTMLButtonElement>(null);
  usePrimitive(
    layerPrimitive,
    { open, modal, returnFocus, onOpenChange: (_event, data) => onOpenChange?.(data.open) },
    withTarget ? { trigger: targetRef, surface: ref } : { surface: ref },
  );
  return (
    <>
      <button>Trigger</button>
      <button ref={targetRef}>Target</button>
      <input aria-label="Elsewhere" />
      <dialog ref={ref} popover={modal ? undefined : 'manual'} data-testid="layer">
        <button>Inside</button>
      </dialog>
    </>
  );
};

describe('layerPrimitive focus return', () => {
  it('returns focus to the element focused before opening when focus was inside', () => {
    const { getByText, rerender } = render(<Example open={false} />);
    getByText('Trigger').focus();
    rerender(<Example open />);
    getByText('Inside').focus();

    rerender(<Example open={false} />);

    expect(getByText('Trigger')).toHaveFocus();
  });

  it('returns focus to the trigger when given', () => {
    const { getByText, rerender } = render(<Example open={false} withTarget />);
    getByText('Trigger').focus();
    rerender(<Example open withTarget />);
    getByText('Inside').focus();

    rerender(<Example open={false} withTarget />);

    expect(getByText('Target')).toHaveFocus();
  });

  it('does not steal focus the user moved outside', () => {
    const { getByText, getByLabelText, rerender } = render(<Example open={false} />);
    getByText('Trigger').focus();
    rerender(<Example open />);
    getByLabelText('Elsewhere').focus();

    rerender(<Example open={false} />);

    expect(getByLabelText('Elsewhere')).toHaveFocus();
  });

  it('returns focus wherever focus is with returnFocus="always"', () => {
    const { getByText, getByLabelText, rerender } = render(<Example open={false} returnFocus="always" />);
    getByText('Trigger').focus();
    rerender(<Example open returnFocus="always" />);
    getByLabelText('Elsewhere').focus();

    rerender(<Example open={false} returnFocus="always" />);

    expect(getByText('Trigger')).toHaveFocus();
  });

  it('never moves focus without returnFocus', () => {
    const { getByText, rerender } = render(<Example open={false} returnFocus={false} />);
    getByText('Trigger').focus();
    rerender(<Example open returnFocus={false} />);
    getByText('Inside').focus();

    rerender(<Example open={false} returnFocus={false} />);

    expect(getByText('Trigger')).not.toHaveFocus();
  });

  it('returns focus after a browser close', () => {
    const { getByText, getByTestId, rerender } = render(<Example open={false} onOpenChange={() => undefined} />);
    getByText('Trigger').focus();
    rerender(<Example open onOpenChange={() => undefined} />);
    getByText('Inside').focus();

    act(() => {
      (getByTestId('layer') as HTMLDialogElement).hidePopover();
      getByText('Inside').blur();
      getByTestId('layer').dispatchEvent(Object.assign(new Event('toggle'), { newState: 'closed' }));
    });

    expect(getByText('Trigger')).toHaveFocus();
  });

  it.each([true, 'always'] as const)('returns focus once per close with returnFocus=%s', returnFocus => {
    const { getByText, getByTestId, rerender } = render(<Example open={false} returnFocus={returnFocus} />);
    getByText('Trigger').focus();
    rerender(<Example open returnFocus={returnFocus} />);
    getByText('Inside').focus();
    rerender(<Example open={false} returnFocus={returnFocus} />);
    expect(getByText('Trigger')).toHaveFocus();

    getByText('Target').focus();
    act(() => {
      getByTestId('layer').dispatchEvent(Object.assign(new Event('toggle'), { newState: 'closed' }));
    });

    expect(getByText('Target')).toHaveFocus();
  });

  it('returns focus to the element focused before a browser open, not to the [autofocus] element inside', async () => {
    const NativeOpen = () => {
      const [open, setOpen] = React.useState(false);
      return <Example open={open} onOpenChange={setOpen} />;
    };
    const { getByText, getByTestId } = render(<NativeOpen />);
    const layer = getByTestId('layer') as HTMLDialogElement;
    getByText('Trigger').focus();

    // A `popovertarget` invoker: the layer opens once React accepted it, and then takes focus.
    layer.dispatchEvent(Object.assign(new Event('beforetoggle', { cancelable: true }), { newState: 'open' }));
    expect(isPopoverOpen(layer)).toBe(false);
    await waitFor(() => expect(isPopoverOpen(layer)).toBe(true));
    getByText('Inside').focus();

    act(() => {
      layer.hidePopover();
      getByText('Inside').blur();
      layer.dispatchEvent(Object.assign(new Event('toggle'), { newState: 'closed' }));
    });

    expect(getByText('Trigger')).toHaveFocus();
  });

  it('returns focus to a control inside another shadow root, not to its host', () => {
    const host = document.createElement('div');
    document.body.append(host);
    const shadowTrigger = document.createElement('button');
    host.attachShadow({ mode: 'open' }).append(shadowTrigger);

    const { getByText, rerender } = render(<Example open={false} />);
    shadowTrigger.focus();
    rerender(<Example open />);
    getByText('Inside').focus();
    rerender(<Example open={false} />);

    expect(host.shadowRoot!.activeElement).toBe(shadowTrigger);
    host.remove();
  });
});

describe('layerPrimitive with a modal <dialog>', () => {
  const ModalLayer = ({
    open,
    children,
    onOpenChange,
  }: {
    open: boolean;
    children?: React.ReactNode;
    onOpenChange?: LayerOptions['onOpenChange'];
  }) => {
    const ref = React.useRef<HTMLDialogElement>(null);
    usePrimitive(layerPrimitive, { open, modal: true, onOpenChange }, { surface: ref });
    const { shouldRender } = useLayerPresence(ref, { open, unmountOnClose: false });
    return shouldRender ? (
      <dialog ref={ref} data-testid="layer">
        {children}
      </dialog>
    ) : null;
  };

  it('opens and closes it with open, without reporting that', () => {
    const onOpenChange = jest.fn();
    const { getByTestId, rerender } = render(<ModalLayer open onOpenChange={onOpenChange} />);
    const layer = getByTestId('layer') as HTMLDialogElement;
    expect(layer.open).toBe(true);
    expect(layer).not.toHaveAttribute('popover');

    rerender(<ModalLayer open={false} onOpenChange={onOpenChange} />);
    expect(layer.open).toBe(false);
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it('leaves cancel to the browser and reports the close that follows', () => {
    const onOpenChange = jest.fn();
    const { getByTestId } = render(<ModalLayer open onOpenChange={onOpenChange} />);
    const layer = getByTestId('layer');
    const cancelEvent = new Event('cancel', { cancelable: true });
    const closeEvent = new Event('close');

    act(() => {
      layer.dispatchEvent(cancelEvent);
    });
    expect(cancelEvent.defaultPrevented).toBe(false);
    expect(onOpenChange).not.toHaveBeenCalled();

    act(() => {
      layer.removeAttribute('open');
      layer.dispatchEvent(closeEvent);
    });
    expect(onOpenChange).toHaveBeenCalledTimes(1);
    expect(onOpenChange).toHaveBeenCalledWith(closeEvent, { open: false });
  });

  it('ignores close events from descendants', () => {
    const onOpenChange = jest.fn();
    const { getByTestId } = render(
      <ModalLayer open onOpenChange={onOpenChange}>
        <span data-testid="child" />
      </ModalLayer>,
    );

    act(() => {
      getByTestId('child').dispatchEvent(new Event('cancel', { cancelable: true, bubbles: true }));
      getByTestId('child').dispatchEvent(new Event('close', { bubbles: true }));
    });

    expect(onOpenChange).not.toHaveBeenCalled();
    expect((getByTestId('layer') as HTMLDialogElement).open).toBe(true);
  });

  it.each([true, false])('asks before the browser opens it (accepted: %s)', async accepted => {
    const onOpenChange = jest.fn();
    const Controlled = () => {
      const [open, setOpen] = React.useState(false);
      return (
        <ModalLayer
          open={open}
          onOpenChange={(event, data) => {
            onOpenChange(event, data);
            setOpen(accepted && data.open);
          }}
        />
      );
    };
    const { getByTestId } = render(<Controlled />);
    const layer = getByTestId('layer') as HTMLDialogElement;
    const event = Object.assign(new Event('beforetoggle', { cancelable: true }), { newState: 'open' });

    layer.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);

    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(event, { open: true }));
    await waitFor(() => expect(layer.open).toBe(accepted));
  });

  it('applies a switch from modal to a popover on the next open', () => {
    const onOpenChange = jest.fn();
    const { getByTestId, rerender } = render(<Example open modal onOpenChange={onOpenChange} />);
    const layer = getByTestId('layer') as HTMLDialogElement;
    expect(layer.open).toBe(true);

    rerender(<Example open onOpenChange={onOpenChange} />);
    expect(layer.open).toBe(true);
    expect(isPopoverOpen(layer)).toBe(false);

    rerender(<Example open={false} onOpenChange={onOpenChange} />);
    rerender(<Example open onOpenChange={onOpenChange} />);
    expect(layer.open).toBe(false);
    expect(isPopoverOpen(layer)).toBe(true);
    expect(onOpenChange).not.toHaveBeenCalled();
  });
});
