/** @jsxImportSource @solidjs/web */
import { createSignal } from 'solid-js';
import type { JSX } from '@solidjs/web';
import {
  Dialog,
  DialogClose,
  DialogDescription,
  DialogSurface,
  DialogTitle,
  DialogTrigger,
  Menu,
  MenuItem,
  MenuSurface,
  MenuTrigger,
  Popover,
  PopoverClose,
  PopoverSurface,
  PopoverTrigger,
  Tab,
  TabList,
  TabPanel,
  Tabs,
  Tooltip,
  TooltipSurface,
  TooltipTrigger,
} from '../../src/solid/index';

export const App = (): JSX.Element => {
  const [open, setOpen] = createSignal(false);
  const [locked, setLocked] = createSignal(true);
  const [log, setLog] = createSignal('none');

  return (
    <main>
      <Popover position="below" align="start" offset={8} onOpenChange={(_, data) => setLog(`popover ${data.open}`)}>
        <PopoverTrigger>Popover</PopoverTrigger>
        <PopoverSurface aria-label="Details">
          <p>Popover content</p>
          <PopoverClose>Close popover</PopoverClose>
        </PopoverSurface>
      </Popover>

      <Popover open={open()} onOpenChange={(_, data) => setOpen(data.open && !locked())}>
        <PopoverTrigger>Controlled</PopoverTrigger>
        <PopoverSurface aria-label="Controlled">Controlled content</PopoverSurface>
      </Popover>
      <button data-part="button" onClick={() => setLocked(!locked())}>
        {locked() ? 'Unlock' : 'Lock'}
      </button>
      <button data-part="button" onClick={() => setOpen(true)}>
        Open programmatically
      </button>

      <Dialog onOpenChange={(_, data) => setLog(`dialog ${data.open}`)}>
        <DialogTrigger>Dialog</DialogTrigger>
        <DialogSurface>
          <DialogTitle>Delete file?</DialogTitle>
          <DialogDescription>This cannot be undone.</DialogDescription>
          <DialogClose>Cancel</DialogClose>
        </DialogSurface>
      </Dialog>

      <Tooltip delay={100} offset={4}>
        <TooltipTrigger>Tooltip</TooltipTrigger>
        <TooltipSurface>Tooltip content</TooltipSurface>
      </Tooltip>

      <Menu>
        <MenuTrigger>Menu</MenuTrigger>
        <MenuSurface>
          <MenuItem disabled>Undo</MenuItem>
          <MenuItem onClick={() => setLog('cut')}>Cut</MenuItem>
          <MenuItem onClick={() => setLog('copy')}>Copy</MenuItem>
          <MenuItem onClick={() => setLog('paste')}>Paste</MenuItem>
        </MenuSurface>
      </Menu>

      <Tabs defaultValue="two" onValueChange={(_, data) => setLog(`tab ${data.value}`)}>
        <TabList aria-label="Sections">
          <Tab value="one">One</Tab>
          <Tab value="two">Two</Tab>
          <Tab value="three">Three</Tab>
        </TabList>
        <TabPanel value="one">Panel one</TabPanel>
        <TabPanel value="two">Panel two</TabPanel>
        <TabPanel value="three">Panel three</TabPanel>
      </Tabs>

      <output>{log()}</output>
    </main>
  );
};
