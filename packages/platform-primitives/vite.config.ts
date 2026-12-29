import { transformAsync } from '@babel/core';
import { resolve } from 'node:path';
import { defineConfig, type Plugin } from 'vite';

const root = resolve(__dirname, 'playground');

/** `@solidjs/vite-plugin` requires a newer Vite than the one used in this repository. */
const solidJsx = (): Plugin => ({
  name: 'solid-jsx',
  enforce: 'pre',
  async transform(code, id, options) {
    if (!/playground\/solid\/.*\.tsx$/.test(id)) {
      return;
    }
    const result = await transformAsync(code, {
      filename: id,
      babelrc: false,
      configFile: false,
      sourceMaps: true,
      presets: ['@babel/preset-typescript'],
      plugins: [['@solidjs/babel-plugin', { generate: options?.ssr ? 'ssr' : 'dom', hydratable: true }]],
    });
    return { code: result!.code!, map: result!.map };
  },
});

/** Renders the React and Solid pages on the server, so that the markup can be tested before and after hydration. */
const serverRendering = (): Plugin => ({
  name: 'server-rendering',
  transformIndexHtml: {
    order: 'pre',
    async handler(html, { server, path }) {
      if (!server) {
        return html;
      }
      const { themeCss } = await server.ssrLoadModule('/theme.ts');
      const { createStructureCss } = await server.ssrLoadModule('/../src/css/structure.ts');
      const [, framework, page] = /^\/(react|solid)(-form)?\.html$/.exec(path) ?? [];
      const { body, head } = framework
        ? await server.ssrLoadModule(`/${framework}/server.tsx`).then(module => module.render(page ? 'form' : 'main'))
        : { body: '', head: '' };

      return html
        .replace('</head>', () => `<style>${themeCss}${createStructureCss()}</style>${head}</head>`)
        .replace('<!--ssr-->', () => body);
    },
  },
});

export default defineConfig({
  root,
  plugins: [solidJsx(), serverRendering()],
  resolve: {
    alias: {
      '@fluentui/platform-primitives-core-preview': resolve(
        __dirname,
        '../react-components/platform-primitives-core-preview/src/index.ts',
      ),
      '@fluentui/tokens': resolve(__dirname, '../tokens/src/index.ts'),
    },
  },
  esbuild: { jsx: 'automatic', target: 'es2022' },
  server: { port: 5199, strictPort: true, fs: { allow: [resolve(__dirname, '../..')] } },
});
