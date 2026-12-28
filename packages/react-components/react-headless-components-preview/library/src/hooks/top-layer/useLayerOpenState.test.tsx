import * as React from 'react';
import { act, render, waitFor } from '@testing-library/react';
import { useLayerPresence } from './useLayerPresence';
import { useLayerOpenState } from './useLayerOpenState';
import { isPopoverOpen } from './utils';
import type { PopoverMode, TopLayerOpenChangeData, UseLayerOpenStateOptions } from './types';

type LayerProps = Omit<UseLayerOpenStateOptions, 'mode'> & { mode?: PopoverMode };

const Layer = ({ mode = 'auto', ...options }: LayerProps) => {
  const ref = React.useRef<HTMLDivElement>(null);
  useLayerOpenState(ref, { mode, ...options });
  return <div ref={ref} popover={mode} data-testid="layer" />;
};

describe('useLayerOpenState', () => {
  it('shows and hides a controlled popover', () => {
    const { getByTestId, rerender } = render(<Layer open mode="manual" />);
    expect(isPopoverOpen(getByTestId('layer'))).toBe(true);

    rerender(<Layer open={false} mode="manual" />);
    expect(isPopoverOpen(getByTestId('layer'))).toBe(false);
  });

  it('reports a light dismiss', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation();
    const onOpenChange = jest.fn();
    const { getByTestId } = render(<Layer open onOpenChange={onOpenChange} />);

    act(() => getByTestId('layer').hidePopover());

    await waitFor(() =>
      expect(onOpenChange).toHaveBeenCalledWith(false, expect.objectContaining({ type: 'light-dismiss' })),
    );
    warn.mockRestore();
  });

  it('does not report changes made through open', () => {
    const onOpenChange = jest.fn();
    const { rerender } = render(<Layer open onOpenChange={onOpenChange} />);
    rerender(<Layer open={false} onOpenChange={onOpenChange} />);

    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it('reports a native open, and hides it again when open stays false', async () => {
    const onOpenChange = jest.fn();
    const { getByTestId } = render(<Layer open={false} onOpenChange={onOpenChange} />);

    act(() => getByTestId('layer').showPopover());

    await waitFor(() =>
      expect(onOpenChange).toHaveBeenCalledWith(true, expect.objectContaining({ type: 'native-open' })),
    );
    await waitFor(() => expect(isPopoverOpen(getByTestId('layer'))).toBe(false));
  });

  it('switches mode while open without reporting a close', async () => {
    const onOpenChange = jest.fn();
    const { getByTestId, rerender } = render(<Layer open mode="manual" onOpenChange={onOpenChange} />);
    rerender(<Layer open mode="auto" onOpenChange={onOpenChange} />);

    await waitFor(() => expect(isPopoverOpen(getByTestId('layer'))).toBe(true));
    expect(getByTestId('layer').getAttribute('popover')).toBe('auto');
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it('calls onShow once per show', () => {
    const onShow = jest.fn();
    const { rerender } = render(<Layer open onShow={onShow} />);
    rerender(<Layer open onShow={onShow} />);
    expect(onShow).toHaveBeenCalledTimes(1);

    rerender(<Layer open={false} onShow={onShow} />);
    rerender(<Layer open onShow={onShow} />);
    expect(onShow).toHaveBeenCalledTimes(2);
  });

  describe('with useLayerPresence', () => {
    type TestLayerProps = {
      open?: boolean;
      mode?: PopoverMode;
      unmountOnClose?: boolean;
      onShow?: (element: HTMLElement) => void;
      onClose?: (data: TopLayerOpenChangeData) => void;
      onOpen?: (event: Event) => void;
    };

    const TestLayer = ({ open = false, mode = 'auto', unmountOnClose, onShow, onClose, onOpen }: TestLayerProps) => {
      const ref = React.useRef<HTMLDivElement>(null);
      const onOpenChange =
        onClose || onOpen
          ? (nextOpen: boolean, data: TopLayerOpenChangeData) => (nextOpen ? onOpen?.(data.event) : onClose?.(data))
          : undefined;
      useLayerOpenState(ref, { open, mode, onOpenChange, onShow });
      const { shouldRender } = useLayerPresence(ref, { open, unmountOnClose });

      if (!shouldRender) {
        return null;
      }

      return <div ref={ref} popover={mode} data-testid="layer" />;
    };

    const flush = () =>
      act(
        () =>
          new Promise<void>(resolve => {
            setTimeout(resolve, 0);
          }),
      );

    it.each(['auto', 'manual'] as const)('shows a popover="%s" element when open', mode => {
      const { getByTestId } = render(<TestLayer open mode={mode} />);
      const layer = getByTestId('layer');

      expect(layer).toHaveAttribute('popover', mode);
      expect(isPopoverOpen(layer)).toBe(true);
    });

    it('keeps popover="hint" as rendered', () => {
      const { getByTestId } = render(<TestLayer open mode="hint" />);
      expect(getByTestId('layer')).toHaveAttribute('popover', 'hint');
    });

    it('reports a native popover dismissal with the toggle event', async () => {
      const onClose = jest.fn();
      const { getByTestId } = render(<TestLayer open onClose={onClose} />);

      act(() => {
        getByTestId('layer').hidePopover();
      });

      await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
      expect(onClose.mock.calls[0][0].type).toBe('light-dismiss');
      expect(onClose.mock.calls[0][0].event.type).toBe('toggle');
    });

    it('reports a native open with the toggle event', async () => {
      const onOpen = jest.fn();
      const { getByTestId } = render(<TestLayer open={false} unmountOnClose={false} mode="manual" onOpen={onOpen} />);

      act(() => {
        getByTestId('layer').showPopover();
      });

      await waitFor(() => expect(onOpen).toHaveBeenCalledTimes(1));
      expect(onOpen.mock.calls[0][0].type).toBe('toggle');
    });

    it('warns once about a native open without onOpenChange', async () => {
      const consoleWarn = jest.spyOn(console, 'warn').mockImplementation();
      const { getByTestId } = render(<TestLayer open={false} unmountOnClose={false} mode="manual" />);
      const layer = getByTestId('layer');

      act(() => layer.showPopover());
      await waitFor(() => expect(consoleWarn).toHaveBeenCalledTimes(1));
      act(() => layer.hidePopover());
      act(() => layer.showPopover());
      await flush();

      expect(consoleWarn).toHaveBeenCalledTimes(1);
      expect(consoleWarn.mock.calls[0][0]).toContain('Pass `onOpenChange`');
      consoleWarn.mockRestore();
    });

    it('reports native closes for an element mounted only while open', async () => {
      const onClose = jest.fn();
      const MountedWhileOpen = ({ open }: { open: boolean }) => {
        const ref = React.useRef<HTMLDivElement>(null);
        useLayerOpenState(ref, { open, mode: 'auto', onOpenChange: (_, data) => onClose(data) });
        return open ? <div ref={ref} popover="auto" data-testid="layer" /> : null;
      };
      const { getByTestId, rerender } = render(<MountedWhileOpen open={false} />);
      rerender(<MountedWhileOpen open />);

      act(() => {
        getByTestId('layer').hidePopover();
      });

      await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
      expect(onClose.mock.calls[0][0].type).toBe('light-dismiss');
    });

    it('does not report closes it caused itself', async () => {
      const onClose = jest.fn();
      const { rerender } = render(<TestLayer open onClose={onClose} />);
      rerender(<TestLayer open={false} unmountOnClose={false} onClose={onClose} />);

      await flush();
      expect(onClose).not.toHaveBeenCalled();
    });

    it('shows an element that replaces the open one, and calls onShow for it', () => {
      const onShow = jest.fn();
      const Example = ({ version }: { version: number }) => {
        const ref = React.useRef<HTMLDivElement>(null);
        useLayerOpenState(ref, { open: true, mode: 'manual', onShow });
        return <div key={version} ref={ref} popover="manual" data-testid="layer" />;
      };
      const { getByTestId, rerender } = render(<Example version={1} />);
      rerender(<Example version={2} />);

      expect(isPopoverOpen(getByTestId('layer'))).toBe(true);
      expect(onShow).toHaveBeenCalledTimes(2);
      expect(onShow).toHaveBeenLastCalledWith(getByTestId('layer'));
    });

    it('shows an element that mounts after open became true, and calls onShow for it', () => {
      const onShow = jest.fn();
      const Example = ({ ready }: { ready: boolean }) => {
        const ref = React.useRef<HTMLDivElement>(null);
        useLayerOpenState(ref, { open: true, mode: 'manual', onShow });
        return ready ? <div ref={ref} popover="manual" data-testid="layer" /> : null;
      };
      const { getByTestId, rerender } = render(<Example ready={false} />);
      rerender(<Example ready />);

      expect(isPopoverOpen(getByTestId('layer'))).toBe(true);
      expect(onShow).toHaveBeenCalledTimes(1);
    });

    it('stays closed and warns when the consumer keeps open after a browser close', async () => {
      const consoleWarn = jest.spyOn(console, 'warn').mockImplementation();
      const onClose = jest.fn();
      const { getByTestId } = render(<TestLayer open onClose={onClose} />);
      const layer = getByTestId('layer');

      act(() => {
        layer.hidePopover();
      });

      await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
      expect(isPopoverOpen(layer)).toBe(false);
      await waitFor(() => expect(consoleWarn).toHaveBeenCalledWith(expect.stringContaining('`open` stayed true')));
      consoleWarn.mockRestore();
    });

    it('does not warn when the consumer closes after a browser close', async () => {
      const consoleWarn = jest.spyOn(console, 'warn').mockImplementation();
      const Example = () => {
        const [open, setOpen] = React.useState(true);
        return <TestLayer open={open} onClose={() => setOpen(false)} />;
      };
      const { getByTestId } = render(<Example />);

      act(() => {
        getByTestId('layer').hidePopover();
      });
      await flush();

      expect(consoleWarn).not.toHaveBeenCalled();
      consoleWarn.mockRestore();
    });

    it('does not keep re-showing two auto layers that both stay open', async () => {
      jest.spyOn(console, 'warn').mockImplementation();
      const onCloseA = jest.fn();
      const onCloseB = jest.fn();
      render(
        <>
          <TestLayer open onClose={onCloseA} />
          <TestLayer open onClose={onCloseB} />
        </>,
      );

      await act(
        () =>
          new Promise<void>(resolve => {
            setTimeout(resolve, 200);
          }),
      );

      expect(onCloseA.mock.calls.length + onCloseB.mock.calls.length).toBeLessThanOrEqual(1);
      jest.restoreAllMocks();
    });
  });
});
