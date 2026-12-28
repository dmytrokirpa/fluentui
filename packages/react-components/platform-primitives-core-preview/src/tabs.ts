import { definePrimitive, partId } from './definePrimitive';
import type { InstanceContext, RenderContext } from './types';

export interface TabsOptions {
  /** Controls the selected tab. */
  value?: string;
  defaultValue?: string;
  onValueChange?: (event: Event, data: { value: string }) => void;
  orientation?: 'horizontal' | 'vertical';
  /** `auto` selects a tab when it is focused, `manual` when it is pressed. */
  activation?: 'auto' | 'manual';
}

export interface TabsState {
  value?: string;
}

export interface TabProps {
  /** Associates a tab with its panel. */
  value: string;
}

const selectedValue = ({ options, state }: RenderContext<TabsOptions, TabsState>) => options.value ?? state.value;

function select(event: Event, ctx: InstanceContext<TabsOptions, TabsState>, value: string) {
  if (value !== selectedValue(ctx)) {
    ctx.setState({ value });
    ctx.options.onValueChange?.(event, { value });
  }
}

/** Tabs: focusgroup. The platform has no notion of selection, so this is the one primitive with state of its own. */
export const tabs = definePrimitive<TabsOptions, TabsState>()({
  name: 'tabs',
  options: {
    value: 'string',
    defaultValue: 'string',
    onValueChange: 'event',
    orientation: 'string',
    activation: 'string',
  },
  state: ({ defaultValue }) => ({ value: defaultValue }),
  parts: {
    list: {
      tag: 'div',
      attrs: ({ options: { orientation } }) => ({
        role: 'tablist',
        // `nomemory`: Tab enters the list at the selected tab (`focusgroupstart`), not at the last focused one.
        focusgroup: orientation === 'vertical' ? 'tablist block nomemory' : 'tablist nomemory',
        'aria-orientation': orientation === 'vertical' ? 'vertical' : undefined,
      }),
    },
    tab: {
      tag: 'button',
      props: ['value'],
      attrs(ctx, { value }: TabProps) {
        const selected = value === selectedValue(ctx);
        return {
          type: 'button',
          role: 'tab',
          id: partId(ctx, 'tab', value),
          focusgroupstart: selected ? '' : undefined,
          'aria-selected': `${selected}`,
          'aria-controls': partId(ctx, 'panel', value),
        };
      },
      on: {
        focus(event: FocusEvent, ctx, { value }: TabProps) {
          if (ctx.options.activation !== 'manual') {
            select(event, ctx, value);
          }
        },
        click: (event: MouseEvent, ctx, { value }: TabProps) => select(event, ctx, value),
      },
    },
    panel: {
      tag: 'div',
      props: ['value'],
      attrs: (ctx, { value }: TabProps) => ({
        role: 'tabpanel',
        id: partId(ctx, 'panel', value),
        tabindex: 0,
        hidden: value === selectedValue(ctx) ? undefined : true,
        'aria-labelledby': partId(ctx, 'tab', value),
      }),
    },
  },
});
