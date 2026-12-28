/** @jsxImportSource @solidjs/web */
import { hydrate, render } from '@solidjs/web';
import { ready } from '../ready';
import { App } from './App';
import { FormApp } from './FormApp';

const Page = () => (location.pathname.includes('-form') ? <FormApp /> : <App />);

const root = document.getElementById('root')!;

// Add `?client` to the URL to render the page without the markup from the server.
if (new URLSearchParams(location.search).has('client')) {
  root.replaceChildren();
  render(() => <Page />, root);
} else {
  hydrate(() => <Page />, root);
}
ready();
