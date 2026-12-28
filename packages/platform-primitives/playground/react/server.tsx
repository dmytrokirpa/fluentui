import * as React from 'react';
import { renderToString } from 'react-dom/server';
import { App } from './App';
import { FormApp } from './FormApp';

export const render = (page: string): { body: string; head: string } => ({
  body: renderToString(<React.StrictMode>{page === 'form' ? <FormApp /> : <App />}</React.StrictMode>),
  head: '',
});
