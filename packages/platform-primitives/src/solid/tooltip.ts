import { tooltip } from '@fluentui/platform-primitives-core';
import { createParts } from './createParts';

const parts = createParts(tooltip);

export const Tooltip = parts.Root;
export const TooltipTrigger = parts.Trigger;
export const TooltipSurface = parts.Surface;
