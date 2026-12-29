// eslint-disable-next-line @fluentui/react-components/enforce-use-client -- `createParts` is called on evaluation
'use client';

import { field } from '@fluentui/platform-primitives-core-preview';
import { createParts } from './createParts';

const parts = createParts(field);

export const Field = parts.Root;
export const FieldContainer = parts.Container;
export const FieldLabel = parts.Label;
export const FieldInput = parts.Input;
export const FieldTextarea = parts.Textarea;
export const FieldSelect = parts.Select;
export const Checkbox = parts.Checkbox;
export const Switch = parts.Switch;
export const FieldHint = parts.Hint;
export const FieldMessage = parts.Message;
export const FieldError = parts.Error;
