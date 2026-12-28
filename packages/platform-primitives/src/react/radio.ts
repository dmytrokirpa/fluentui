// eslint-disable-next-line @fluentui/react-components/enforce-use-client -- `createParts` is called on evaluation
'use client';

import { radio } from '@fluentui/platform-primitives-core-preview';
import { createParts } from './createParts';

const parts = createParts(radio);

export const RadioGroup = parts.Root;
export const RadioFieldset = parts.Group;
export const RadioLegend = parts.Legend;
export const RadioLabel = parts.Label;
export const Radio = parts.Input;
export const RadioHint = parts.Hint;
export const RadioMessage = parts.Message;
export const RadioError = parts.Error;
