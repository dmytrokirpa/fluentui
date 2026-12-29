/* eslint-disable @nx/workspace-no-restricted-globals, @fluentui/react-components/enforce-use-client -- entry point for a script tag, it is only loaded by browsers */
import { loadPolyfills } from '../polyfills/index';
import { install } from './index';

install(document);
loadPolyfills(window);
