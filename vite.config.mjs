import { defineConfig } from 'vite';
import aurelia from '@aurelia/vite-plugin';
import { resolve, join, sep } from 'path';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import copy from 'rollup-plugin-copy';

// Stamp of the hook's sources: the hook carries it and the panel compares it, so an open page with an older hook is told to reload
function hookBuildStamp() {
  const hookFiles = ['src/hook', 'src/hook-plugins'].flatMap((dir) => readdirSync(dir, { recursive: true }).map((f) => join(dir, f))).filter((f) => f.endsWith('.ts'));
  const shared = new Set();
  for (const f of hookFiles) for (const m of readFileSync(f, 'utf8').matchAll(/from '(?:\.\.\/)+shared\/([\w-]+)'/g)) shared.add(m[1]);
  for (const name of [...shared]) for (const m of readFileSync(`src/shared/${name}.ts`, 'utf8').matchAll(/from '\.\/([\w-]+)'/g)) shared.add(m[1]);
  const files = [...hookFiles, ...[...shared].map((name) => `src/shared/${name}.ts`)].map((f) => f.split(sep).join('/')).sort();
  const hash = createHash('sha1');
  for (const f of files) hash.update(f).update(readFileSync(f, 'utf8').replace(/\r\n/g, '\n'));
  return hash.digest('hex').slice(0, 8);
}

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

// The bars (user, 2026-12-20: hook.js 260,000, hook-plugins.js 20,000, prehook.js 4,096); watch builds are unminified, so they only warn. HOOK_SIZES=1 lists the largest modules
export function sizeBar(file, max) {
  return {
    name: 'aurelia-devtools:size-bar',
    generateBundle(_, bundle) {
      const chunk = bundle[file];
      if (process.env.HOOK_SIZES) for (const [id, m] of Object.entries(chunk.modules).sort((a, b) => b[1].renderedLength - a[1].renderedLength).slice(0, 15)) console.log(m.renderedLength, id);
      const size = Buffer.byteLength(chunk.code);
      const over = `${file} is ${size} bytes, over the ${max}-byte bar`;
      if (process.argv.includes('--watch')) {
        if (size > max) this.warn(`${over} (unminified watch build)`);
        return;
      }
      if (size > max) this.error(over);
      console.log(`${file} ${size.toLocaleString('en-US')} / ${max.toLocaleString('en-US')} bytes (${(max - size).toLocaleString('en-US')} left)`);
    }
  };
}

export default defineConfig(({ mode }) => {
  const production = mode === 'production';
  const define = mode === 'prehook' ? {} : { __HOOK_BUILD__: JSON.stringify(hookBuildStamp()) };

  if (mode === 'hook' || mode === 'hook-plugins') {
    // Page-side hook: a self-contained IIFE evaluated inside the inspected
    // page, so it must not emit import statements or top-level declarations
    // Minified for the release, readable under `bun run start`
    // hook-plugins.js is the plugin tabs' page code, evaluated only when such a tab first needs it
    const plugins = mode === 'hook-plugins';
    return {
      plugins: [wrapHook(), plugins ? sizeBar('hook-plugins.js', 20000) : sizeBar('hook.js', 260000)],
      define,
      build: {
        emptyOutDir: false,
        sourcemap: false,
        target: 'chrome111',
        minify: process.argv.includes('--watch') ? false : 'esbuild',
        outDir: 'dist/build',
        lib: {
          entry: resolve(__dirname, plugins ? 'src/hook-plugins/index.ts' : 'src/hook/index.ts'),
          formats: ['iife'],
          name: plugins ? 'AureliaDevtoolsHookPlugins' : 'AureliaDevtoolsHook',
          fileName: () => (plugins ? 'hook-plugins.js' : 'hook.js')
        }
      }
    };
  }

  if (mode === 'prehook') {
    // MAIN-world content script: a separate IIFE so Rollup cannot move shared
    // code into a chunk that a content script would have to import
    return {
      plugins: [sizeBar('prehook.js', 4096)],
      build: {
        emptyOutDir: false,
        sourcemap: false,
        target: 'chrome111',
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
    define,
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
