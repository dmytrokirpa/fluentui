import { loadPolyfills } from '../src/polyfills/index';

/** Called by each page once it is interactive. Add `?native` to the URL to see a browser without polyfills. */
export async function ready(): Promise<void> {
  if (!new URLSearchParams(location.search).has('native')) {
    await loadPolyfills(window);
  }
  document.documentElement.dataset.ready = '';
}
