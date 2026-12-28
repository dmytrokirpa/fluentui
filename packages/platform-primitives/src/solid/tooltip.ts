import { tooltip } from '@fluentui/platform-primitives-core-preview';
import { createParts } from './createParts';

const parts = createParts(tooltip);

export const Tooltip = parts.Root;
export const TooltipTrigger = parts.Trigger;
export const TooltipSurface = parts.Surface;
