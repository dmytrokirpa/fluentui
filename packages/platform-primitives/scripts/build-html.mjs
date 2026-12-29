// Builds the files for pages without a bundler: `platform.css`, and `platform.js` for menus, tabs, comboboxes, fields and polyfills.
import { build } from 'esbuild';
import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const outdir = resolve(root, 'dist/html');
const alias = {
  '@fluentui/platform-primitives-core-preview': resolve(
    root,
    '../react-components/platform-primitives-core-preview/src/index.ts',
  ),
  '@fluentui/tokens': resolve(root, '../tokens/src/index.ts'),
};

/** Evaluates TypeScript modules, the CSS is generated from the source of the primitives and tokens. */
async function load(contents) {
  const stdin = { contents, resolveDir: root, loader: 'ts' };
  const { outputFiles } = await build({ stdin, alias, bundle: true, format: 'esm', write: false });
  return import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].contents).toString('base64')}`);
}

const { createStructureCss, webDarkTheme, webLightTheme } = await load(`
  export { createStructureCss } from './src/css/structure';
  export { webDarkTheme, webLightTheme } from '@fluentui/tokens';
`);
const fluentCss = await readFile(resolve(root, 'src/css/fluent.css'), 'utf8');

const usedTokens = [...new Set(Array.from(fluentCss.matchAll(/var\(--(\w+)\)/g), ([, name]) => name))].sort();
const declare = (theme, names) => names.map(name => `--${name}: ${theme[name]};`).join('\n');
const themedTokens = usedTokens.filter(name => webLightTheme[name] !== webDarkTheme[name]);

const css = `
:root { color-scheme: light dark; ${declare(webLightTheme, usedTokens)} }
@media (prefers-color-scheme: dark) { :root { ${declare(webDarkTheme, themedTokens)} } }
${createStructureCss()}
${fluentCss}`;

const options = { alias, outdir, bundle: true, minify: true, format: 'esm', target: 'es2022', logLevel: 'info' };
await Promise.all([
  // Browsers without a feature ignore it, there is nothing to transform.
  build({
    ...options,
    target: 'esnext',
    stdin: { contents: css, loader: 'css', sourcefile: 'platform.css' },
    entryNames: 'platform',
  }),
  // Polyfills are separate files that are only loaded where they are needed.
  build({ ...options, splitting: true, entryPoints: { platform: resolve(root, 'src/html/auto.ts') } }),
]);
