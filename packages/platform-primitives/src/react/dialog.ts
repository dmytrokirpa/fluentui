// eslint-disable-next-line @fluentui/react-components/enforce-use-client -- `createParts` is called on evaluation
'use client';

import { dialog } from '@fluentui/platform-primitives-core-preview';
import { createParts } from './createParts';

const parts = createParts(dialog);

export const Dialog = parts.Root;
export const DialogTrigger = parts.Trigger;
export const DialogSurface = parts.Surface;
export const DialogTitle = parts.Title;
export const DialogDescription = parts.Description;
export const DialogClose = parts.Close;
