import { menu } from '@fluentui/platform-primitives-core-preview';
import { createParts } from './createParts';

const parts = createParts(menu);

export const Menu = parts.Root;
export const MenuTrigger = parts.Trigger;
export const MenuSurface = parts.Surface;
export const MenuItem = parts.Item;
