/** @jsxImportSource @solidjs/web */
import { generateHydrationScript, renderToString } from '@solidjs/web';
import { App } from './App';
import { FormApp } from './FormApp';

export const render = (page: string): { body: string; head: string } => ({
  body: renderToString(() => (page === 'form' ? <FormApp /> : <App />)),
  head: generateHydrationScript(),
});
