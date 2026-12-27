/** @jsxImportSource @solidjs/web */
import { hydrate } from '@solidjs/web';
import { App } from './App';

hydrate(() => <App />, document.getElementById('root')!);
document.documentElement.dataset.ready = '';
