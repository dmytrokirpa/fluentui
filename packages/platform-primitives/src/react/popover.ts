// eslint-disable-next-line @fluentui/react-components/enforce-use-client -- `createParts` is called on evaluation
'use client';

import { popover } from '@fluentui/platform-primitives-core-preview';
import { createParts } from './createParts';

const parts = createParts(popover);

export const Popover = parts.Root;
export const PopoverTrigger = parts.Trigger;
export const PopoverSurface = parts.Surface;
export const PopoverClose = parts.Close;
