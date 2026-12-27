import * as React from 'react';
import { renderToString } from 'react-dom/server';
import { App } from './App';

export const render = (): { body: string; head: string } => ({
  body: renderToString(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  ),
  head: '',
});
