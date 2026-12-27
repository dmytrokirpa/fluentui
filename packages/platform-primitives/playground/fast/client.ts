import { defineAll } from '../../src/fast/index';
import { ready } from '../ready';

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
query<HTMLFormElement>('form').addEventListener('submit', event => {
  event.preventDefault();
  log(new URLSearchParams(new FormData(event.currentTarget as HTMLFormElement) as never).toString());
});
query('#food').addEventListener('valuechange', event => log(`food ${(event as CustomEvent).detail.value}`));
query('#open').addEventListener('click', () => {
  query<HTMLElement & { open: boolean }>('#controlled').open = true;
});

ready();
