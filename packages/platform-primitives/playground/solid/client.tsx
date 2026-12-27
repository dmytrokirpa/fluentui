/** @jsxImportSource @solidjs/web */
import { hydrate } from '@solidjs/web';
import { ready } from '../ready';
import { App } from './App';

hydrate(() => <App />, document.getElementById('root')!);
ready();
