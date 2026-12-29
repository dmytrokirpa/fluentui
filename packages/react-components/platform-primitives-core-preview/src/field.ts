import { definePrimitive, partId } from './definePrimitive';
import {
  createValidation,
  validationOptions,
  validationState,
  type ValidationOptions,
  type ValidationState,
} from './form';
import type { RenderContext } from './types';

export type FieldOptions = ValidationOptions;
export type FieldState = ValidationState;

export interface CheckboxProps {
  /** Shows a mixed state, for which HTML has no attribute. */
  indeterminate?: boolean;
}

const validation = createValidation(['input', 'textarea', 'select', 'checkbox', 'switch']);

const controlAttributes = (ctx: RenderContext<FieldOptions, FieldState>) => ({
  id: partId(ctx, 'control'),
  ...validation.attrs(ctx),
});

/**
 * Label, hint and error message of a form control. The controls are native elements: value, keyboard, form submission
 * and validation belong to the browser. Use one of them per field.
 */
export const field = definePrimitive<FieldOptions, FieldState>()({
  name: 'field',
  options: validationOptions,
  state: validationState,
  update: validation.update,
  parts: {
    /** Optional, for layout. */
    container: { tag: 'div', attrs: () => ({}) },
    label: { tag: 'label', attrs: ctx => ({ for: partId(ctx, 'control') }) },
    /** Any text control, also of another primitive. */
    input: { ...validation.control, tag: 'input', attrs: controlAttributes },
    textarea: { ...validation.control, tag: 'textarea', attrs: controlAttributes },
    select: { ...validation.control, tag: 'select', attrs: controlAttributes },
    checkbox: {
      ...validation.control,
      tag: 'input',
      props: ['indeterminate'],
      attrs: (ctx, _props: CheckboxProps) => ({ type: 'checkbox', ...controlAttributes(ctx) }),
      update(element, _ctx, { indeterminate }: CheckboxProps) {
        if (indeterminate !== undefined) {
          (element as HTMLInputElement).indeterminate = indeterminate;
        }
      },
    },
    switch: {
      ...validation.control,
      tag: 'input',
      attrs: ctx => ({ type: 'checkbox', role: 'switch', ...controlAttributes(ctx) }),
    },
    ...validation.parts,
  },
});
