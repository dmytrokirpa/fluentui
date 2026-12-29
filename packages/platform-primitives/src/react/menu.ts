// eslint-disable-next-line @fluentui/react-components/enforce-use-client -- `createParts` is called on evaluation
'use client';

import { menu } from '@fluentui/platform-primitives-core-preview';
import { createParts } from './createParts';

const parts = createParts(menu);

export const Menu = parts.Root;
export const MenuTrigger = parts.Trigger;
export const MenuSurface = parts.Surface;
export const MenuItem = parts.Item;
