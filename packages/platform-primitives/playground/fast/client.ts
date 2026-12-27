import { defineAll } from '../../src/fast/index';

const query = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const log = (message: string) => (query('output').textContent = message);

await defineAll();

query('#popover').addEventListener('openchange', event => log(`popover ${(event as CustomEvent).detail.open}`));
query('platform-dialog').addEventListener('openchange', event => log(`dialog ${(event as CustomEvent).detail.open}`));
query('platform-tabs').addEventListener('valuechange', event => log(`tab ${(event as CustomEvent).detail.value}`));
query('platform-menu').addEventListener('click', event => {
  const item = (event.target as Element).closest('[data-part="menu-item"]');
  if (item) {
    log(item.textContent!.toLowerCase());
  }
});
query('#open').addEventListener('click', () => {
  query<HTMLElement & { open: boolean }>('#controlled').open = true;
});

document.documentElement.dataset.ready = '';
