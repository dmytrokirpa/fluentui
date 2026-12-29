import {
  combobox,
  dialog,
  field,
  menu,
  popover,
  radio,
  tabs,
  tooltip,
} from '@fluentui/platform-primitives-core-preview';
import { createElement, defineElement } from './createElement';

export { createElement, defineElement };
export type { PrimitiveElement } from './createElement';

export const PopoverElement = /* @__PURE__ */ createElement(popover);
export const DialogElement = /* @__PURE__ */ createElement(dialog);
export const TooltipElement = /* @__PURE__ */ createElement(tooltip);
export const MenuElement = /* @__PURE__ */ createElement(menu);
export const TabsElement = /* @__PURE__ */ createElement(tabs);
export const ComboboxElement = /* @__PURE__ */ createElement(combobox);
export const FieldElement = /* @__PURE__ */ createElement(field);
export const RadioElement = /* @__PURE__ */ createElement(radio);

/** Registers all elements as `<prefix-popover>`, `<prefix-dialog>`, ... */
export async function defineAll(options: { prefix?: string; registry?: CustomElementRegistry } = {}): Promise<void> {
  const { prefix = 'platform', registry } = options;
  const elements = {
    popover: PopoverElement,
    dialog: DialogElement,
    tooltip: TooltipElement,
    menu: MenuElement,
    tabs: TabsElement,
    combobox: ComboboxElement,
    field: FieldElement,
    radio: RadioElement,
  };

  await Promise.all(
    Object.entries(elements).map(([name, type]) => defineElement(type, { name: `${prefix}-${name}`, registry })),
  );
}
