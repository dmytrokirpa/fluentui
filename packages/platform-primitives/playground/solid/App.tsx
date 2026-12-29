/** @jsxImportSource @solidjs/web */
import { createSignal, For } from 'solid-js';
import type { JSX } from '@solidjs/web';
import {
  Combobox,
  ComboboxControl,
  ComboboxEmpty,
  ComboboxField,
  ComboboxInput,
  ComboboxListbox,
  ComboboxOption,
  ComboboxSurface,
  ComboboxTrigger,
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

const foods = [
  { value: 'apple', label: 'Apple' },
  { value: 'banana', label: 'Banana' },
  { value: 'cherry', label: 'Cherry' },
  { value: 'creme', label: 'Crème brûlée' },
  { value: 'mango', label: 'Mango' },
  { value: 'pineapple', label: 'Pineapple' },
];

export const App = (): JSX.Element => {
  const [open, setOpen] = createSignal(false);
  const [locked, setLocked] = createSignal(true);
  const [city, setCity] = createSignal('Oslo');
  const [log, setLog] = createSignal('none');

  return (
    <main>
      <Popover
        position="below"
        align="start"
        offset={8}
        returnFocus
        onOpenChange={(_, data) => setLog(`popover ${data.open}`)}
      >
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

      <form
        onSubmit={event => {
          event.preventDefault();
          setLog(new URLSearchParams(new FormData(event.currentTarget) as never).toString());
        }}
      >
        <Combobox defaultValue="banana" onValueChange={(_, data) => setLog(`food ${data.value}`)}>
          <ComboboxControl>
            <ComboboxInput aria-label="Food" defaultValue="Banana" />
            <ComboboxTrigger>▾</ComboboxTrigger>
          </ComboboxControl>
          <ComboboxSurface>
            <ComboboxListbox aria-label="Foods">
              <For each={foods}>
                {food => (
                  <ComboboxOption value={food.value} aria-disabled={food.value === 'cherry' ? 'true' : undefined}>
                    {food.label}
                  </ComboboxOption>
                )}
              </For>
            </ComboboxListbox>
            <ComboboxEmpty>No results</ComboboxEmpty>
          </ComboboxSurface>
          <ComboboxField name="food" />
        </Combobox>
        <button data-part="button">Submit</button>
        <button data-part="button" type="reset">
          Reset
        </button>
      </form>

      <Combobox value={city()} freeform onValueChange={(_, data) => data.value !== 'Paris' && setCity(data.value)}>
        <ComboboxControl>
          <ComboboxInput aria-label="City" />
        </ComboboxControl>
        <ComboboxSurface>
          <ComboboxListbox aria-label="Cities">
            <ComboboxOption value="Oslo">Oslo</ComboboxOption>
            <ComboboxOption value="Paris">Paris</ComboboxOption>
          </ComboboxListbox>
        </ComboboxSurface>
      </Combobox>

      <output>{log()}</output>
    </main>
  );
};
