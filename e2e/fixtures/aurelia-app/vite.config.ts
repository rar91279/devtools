import { defineConfig, type Connect, type Plugin } from 'vite';
import { fileURLToPath } from 'node:url';
import aurelia from '@aurelia/vite-plugin';

// Chrome's automatic workspace folders file; vite-plugin-devtools-json only covers the dev server, the e2e uses preview
function devtoolsJson(): Plugin {
  const body = JSON.stringify({ workspace: { root: fileURLToPath(new URL('.', import.meta.url)).replace(/[\\/]$/, ''), uuid: '6f1c2d3e-4b5a-4c6d-8e7f-0a1b2c3d4e5f' } });
  const serve: Connect.NextHandleFunction = (request, response, next) => {
    if (request.url !== '/.well-known/appspecific/com.chrome.devtools.json') return next();
    response.setHeader('Content-Type', 'application/json');
    response.end(body);
  };
  return {
    name: 'devtools-json',
    configureServer: (server) => void server.middlewares.use(serve),
    configurePreviewServer: (server) => void server.middlewares.use(serve),
  };
}

// ?isolated serves the page cross-origin isolated, so the Memory tab can show Page memory; the assets are same-origin, so COEP lets them load
function isolated(): Plugin {
  const serve: Connect.NextHandleFunction = (request, response, next) => {
    if (new URL(request.url ?? '/', 'http://fixture').searchParams.has('isolated')) {
      response.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
      response.setHeader('Cross-Origin-Embedder-Policy', 'require-corp');
    }
    next();
  };
  return {
    name: 'isolated',
    configureServer: (server) => void server.middlewares.use(serve),
    configurePreviewServer: (server) => void server.middlewares.use(serve),
  };
}

// indexed.js has no sourceMappingURL comment: its index map is announced only in the SourceMap response header
function sourceMapHeader(): Plugin {
  const serve: Connect.NextHandleFunction = (request, response, next) => {
    if (request.url?.split('?')[0] === '/indexed/indexed.js') response.setHeader('SourceMap', 'indexed.js.map');
    next();
  };
  return {
    name: 'source-map-header',
    configureServer: (server) => void server.middlewares.use(serve),
    configurePreviewServer: (server) => void server.middlewares.use(serve),
  };
}

// the dev server keeps esbuild's esnext target, which leaves the TC39 decorators to Chrome; the builds lower them already
export default defineConfig(({ command }) => ({
  esbuild: command === 'serve' ? { target: 'es2022' } : undefined,
  plugins: [aurelia(), devtoolsJson(), isolated(), sourceMapHeader()],
  build: {
    sourcemap: true,
  },
  // the site-access e2e reaches the preview as aurelia.test, a host that is not always allowed
  preview: {
    allowedHosts: ['aurelia.test'],
  },
  server: {
    port: 5173,
    strictPort: true,
  },
}));
