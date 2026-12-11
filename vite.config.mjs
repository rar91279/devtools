import { defineConfig } from 'vite';
import aurelia from '@aurelia/vite-plugin';
import { resolve } from 'path';
import copy from 'rollup-plugin-copy';

// Extension scripts run as classic scripts sharing one global scope, so
// each bundle is wrapped in an IIFE to keep top-level bindings private
const CLASSIC_SCRIPTS = new Set(['build/detector.js', 'build/contentscript.js', 'build/background.js']);

function wrapClassicScripts() {
  return {
    name: 'aurelia-devtools:wrap-classic-scripts',
    enforce: 'post',
    renderChunk(code, chunk) {
      if (!CLASSIC_SCRIPTS.has(chunk.fileName)) return null;
      return { code: `(() => {\n${code}\n})();\n`, map: null };
    }
  };
}

// esbuild helpers land above a nameless IIFE; one more wrap keeps them out of the page's globals
function wrapHook() {
  return {
    name: 'aurelia-devtools:wrap-hook',
    generateBundle(_, bundle) {
      for (const chunk of Object.values(bundle)) if (chunk.type === 'chunk') chunk.code = `(() => {\n${chunk.code}\n})();\n`;
    }
  };
}

export default defineConfig(({ mode }) => {
  const production = mode === 'production';

  if (mode === 'hook') {
    // Page-side hook: a self-contained IIFE evaluated inside the inspected
    // page, so it must not emit import statements or top-level declarations
    // Minified for the release, readable under `bun run start`
    return {
      plugins: [wrapHook()],
      build: {
        emptyOutDir: false,
        sourcemap: false,
        minify: process.argv.includes('--watch') ? false : 'esbuild',
        outDir: 'dist/build',
        lib: {
          entry: resolve(__dirname, 'src/hook/index.ts'),
          formats: ['iife'],
          name: 'AureliaDevtoolsHook',
          fileName: () => 'hook.js'
        }
      }
    };
  }

  if (mode === 'prehook') {
    // MAIN-world content script: a separate IIFE so Rollup cannot move shared
    // code into a chunk that a content script would have to import
    return {
      build: {
        emptyOutDir: false,
        sourcemap: false,
        minify: true,
        outDir: 'dist/build',
        lib: {
          entry: resolve(__dirname, 'src/prehook/prehook.ts'),
          formats: ['iife'],
          name: 'AureliaDevtoolsPrehook',
          fileName: () => 'prehook.js'
        }
      }
    };
  }

  return {
    root: '.',
    plugins: [
      aurelia(),
      wrapClassicScripts(),
      copy({
        targets: [
          { src: 'src/popups', dest: 'dist' },
          { src: 'images', dest: 'dist' },
          { src: 'sidebar.html', dest: 'dist' },
          { src: 'panel.html', dest: 'dist' },
          { src: 'sources.html', dest: 'dist' },
          { src: 'manifest.json', dest: 'dist' },
          { src: 'src/devtools/devtools.html', dest: 'dist/devtools' },
        ],
        hook: 'writeBundle'
      })
    ],
    build: {
      sourcemap: !production,
      minify: production,
      emptyOutDir: false,
      rollupOptions: {
        input: {
          'build/sidebar': resolve(__dirname, 'src/sidebar/main.ts'),
          'build/panel': resolve(__dirname, 'src/panel/main.ts'),
          'build/sources': resolve(__dirname, 'src/sources/main.ts'),
          'build/detector': resolve(__dirname, 'src/detector/detector.ts'),
          'build/background': resolve(__dirname, 'src/background/background.ts'),
          'build/contentscript': resolve(__dirname, 'src/contentscript/contentscript.ts'),
          'build/devtools': resolve(__dirname, 'src/devtools/devtools.ts'),
        },
        output: {
          dir: 'dist',
          entryFileNames: '[name].js',
          chunkFileNames: 'build/[name]-[hash].js',
          assetFileNames: 'build/[name][extname]'
        }
      }
    },
    resolve: {
      extensions: ['.ts', '.js'],
      alias: {
        '@': resolve(__dirname, 'src')
      }
    }
  };
});
