import { defineConfig, type Plugin } from 'vite';
import base from './vite.config';

// The real /__open-in-editor starts the editor of whoever runs the tests. This one only keeps what it is asked, and
// without a file it lists that, where Vite's own answers 500.
function noEditor(): Plugin {
  const files: string[] = [];
  return {
    name: 'no-editor',
    configureServer: (server) => void server.middlewares.use('/__open-in-editor', (request, response) => {
      const file = new URL(request.url ?? '/', 'http://fixture').searchParams.get('file');
      if (file) {
        files.push(file);
        return response.end();
      }
      response.setHeader('Content-Type', 'application/json');
      response.end(JSON.stringify({ noEditor: files }));
    }),
  };
}

// The Aurelia plugin puts these in the place of the plain names only as it serves a file. Found that late, Vite bundles them
// again and reloads the page, and a page that misses the reload on a first start stays empty
const DEVELOPMENT = ['aurelia', ...['dialog', 'fetch-client', 'i18n', 'kernel', 'metadata', 'router', 'runtime-html', 'state', 'validation', 'validation-html'].map((name) => `@aurelia/${name}`)].map((name) => `${name}/development`);

export default defineConfig((env) => {
  const config = base(env);
  return { ...config, plugins: [noEditor(), ...(config.plugins ?? [])], optimizeDeps: { include: DEVELOPMENT } };
});
