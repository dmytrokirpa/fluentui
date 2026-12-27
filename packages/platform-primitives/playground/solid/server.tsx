/** @jsxImportSource @solidjs/web */
import { generateHydrationScript, renderToString } from '@solidjs/web';
import { App } from './App';

export const render = (): { body: string; head: string } => ({
  body: renderToString(() => <App />),
  head: generateHydrationScript(),
});
