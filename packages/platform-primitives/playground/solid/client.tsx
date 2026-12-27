/** @jsxImportSource @solidjs/web */
import { hydrate, render } from '@solidjs/web';
import { ready } from '../ready';
import { App } from './App';

const root = document.getElementById('root')!;

// Add `?client` to the URL to render the page without the markup from the server.
if (new URLSearchParams(location.search).has('client')) {
  root.replaceChildren();
  render(() => <App />, root);
} else {
  hydrate(() => <App />, root);
}
ready();
