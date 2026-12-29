import * as React from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { ready } from '../ready';
import { App } from './App';
import { FormApp } from './FormApp';

// `hydrateRoot` returns before the page is hydrated.
const Hydrated = ({ children }: { children: React.ReactNode }) => {
  React.useEffect(() => {
    ready();
  }, []);
  return children;
};

const root = document.getElementById('root')!;
const page = (
  <React.StrictMode>
    <Hydrated>{location.pathname.includes('-form') ? <FormApp /> : <App />}</Hydrated>
  </React.StrictMode>
);

// Add `?client` to the URL to render the page without the markup from the server.
if (new URLSearchParams(location.search).has('client')) {
  root.replaceChildren();
  createRoot(root).render(page);
} else {
  hydrateRoot(root, page);
}
