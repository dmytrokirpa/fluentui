import { tabs } from '@fluentui/platform-primitives-core-preview';
import { createParts } from './createParts';

const parts = createParts(tabs);

export const Tabs = parts.Root;
export const TabList = parts.List;
export const Tab = parts.Tab;
export const TabPanel = parts.Panel;
