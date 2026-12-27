import { install } from '../../src/html/index';
import { ready } from '../ready';

const query = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const log = (message: string) => (query('output').textContent = message);

install(document);

// Everything else on this page uses the events of the platform.
query('#details').addEventListener('toggle', event => log(`popover ${(event as ToggleEvent).newState === 'open'}`));
query('#delete-file').addEventListener('toggle', event => log(`dialog ${(event as ToggleEvent).newState === 'open'}`));
query('#edit').addEventListener('click', event => {
  const item = (event.target as Element).closest('[data-part="menu-item"]');
  if (item) {
    log(item.textContent!.trim().toLowerCase());
  }
});
query('[role="tablist"]').addEventListener('valuechange', event => log(`tab ${(event as CustomEvent).detail.value}`));
query<HTMLFormElement>('form').addEventListener('submit', event => {
  event.preventDefault();
  log(new URLSearchParams(new FormData(event.currentTarget as HTMLFormElement) as never).toString());
});
query('[data-part="combobox-control"]').addEventListener('valuechange', event =>
  log(`food ${(event as CustomEvent).detail.value}`),
);
query('#open').addEventListener('click', () => {
  const source = query('[commandfor="controlled"]');
  (query('#controlled').showPopover as (options: { source: HTMLElement }) => void)({ source });
});

ready();
