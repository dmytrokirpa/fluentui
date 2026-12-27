import * as React from 'react';
import { hydrateRoot } from 'react-dom/client';
import { ready } from '../ready';
import { App } from './App';

// `hydrateRoot` returns before the page is hydrated.
const Hydrated = ({ children }: { children: React.ReactNode }) => {
  React.useEffect(() => {
    ready();
  }, []);
  return children;
};

hydrateRoot(
  document.getElementById('root')!,
  <React.StrictMode>
    <Hydrated>
      <App />
    </Hydrated>
  </React.StrictMode>,
);
