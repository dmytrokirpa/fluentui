// eslint-disable-next-line @fluentui/react-components/enforce-use-client -- `createParts` is called on evaluation
'use client';

import { combobox } from '@fluentui/platform-primitives-core-preview';
import { createParts } from './createParts';

const parts = createParts(combobox);

export const Combobox = parts.Root;
export const ComboboxControl = parts.Control;
export const ComboboxInput = parts.Input;
export const ComboboxTrigger = parts.Trigger;
export const ComboboxSurface = parts.Surface;
export const ComboboxListbox = parts.Listbox;
export const ComboboxOption = parts.Option;
export const ComboboxEmpty = parts.Empty;
export const ComboboxField = parts.Field;
