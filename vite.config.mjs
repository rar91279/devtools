import { defineConfig } from 'vite';
import aurelia from '@aurelia/vite-plugin';
import { posix, resolve, sep } from 'path';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import copy from 'rollup-plugin-copy';

// Stamp of the hook's sources: the hook carries it and the panel compares it, so an open page with an older hook is told to reload
// The files behind it are followed through every import, so a change in a module that only another shared module imports counts too
export function importedFiles(entries, read = (file) => readFileSync(file, 'utf8')) {
  const files = new Set(entries);
  for (const file of files) for (const m of read(file).matchAll(/(?:from|import)\s*\(?'(\.[^']+)'/g)) files.add(posix.join(posix.dirname(file), `${m[1]}.ts`));
  return [...files].sort();
}

function hookBuildStamp() {
  const entries = ['src/hook', 'src/hook-plugins', 'src/hook-agents'].flatMap((dir) => readdirSync(dir, { recursive: true }).map((f) => `${dir}/${f.split(sep).join('/')}`)).filter((f) => f.endsWith('.ts'));
  const hash = createHash('sha1');
  for (const f of importedFiles(entries)) hash.update(f).update(readFileSync(f, 'utf8').replace(/\r\n/g, '\n'));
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

// The minifier keeps `const`; `let` behaves the same here and is two bytes shorter. The places come from the parser, so texts stay as they are, and the result is parsed once more
export function letForConst() {
  return {
    name: 'aurelia-devtools:let-for-const',
    generateBundle(_, bundle) {
      if (process.argv.includes('--watch')) return;
      for (const chunk of Object.values(bundle)) {
        if (chunk.type !== 'chunk') continue;
        const starts = [];
        const visit = (node) => {
          if (node.type === 'VariableDeclaration' && node.kind === 'const') starts.push(node.start);
          for (const child of Object.values(node)) if (child && typeof child === 'object') visit(child);
        };
        visit(this.parse(chunk.code));
        for (const at of starts.sort((a, b) => b - a)) chunk.code = `${chunk.code.slice(0, at)}let${chunk.code.slice(at + 'const'.length)}`;
        this.parse(chunk.code);
      }
    }
  };
}

// The bars (user, 2026-12-20: hook.js 260,000, hook-plugins.js 20,000, prehook.js 4,096; 2026-12-24: hook-agents.js 30,000); watch builds are unminified, so they skip the bars. HOOK_SIZES=1 lists the largest modules
export function sizeBar(file, max) {
  return {
    name: 'aurelia-devtools:size-bar',
    generateBundle(_, bundle) {
      const chunk = bundle[file];
      if (process.env.HOOK_SIZES) for (const [id, m] of Object.entries(chunk.modules).sort((a, b) => b[1].renderedLength - a[1].renderedLength).slice(0, 15)) console.log(m.renderedLength, id);
      const size = Buffer.byteLength(chunk.code);
      if (process.argv.includes('--watch')) return;
      if (size > max) this.error(`${file} is ${size} bytes, over the ${max}-byte bar`);
      console.log(`${file} ${size.toLocaleString('en-US')} / ${max.toLocaleString('en-US')} bytes (${(max - size).toLocaleString('en-US')} left)`);
    }
  };
}

// hook-plugins.js is the plugin tabs' page code and hook-agents.js the judgement of the agent tools; both are evaluated only when first needed
const PAGE_SCRIPTS = {
  hook: { bar: 260000, name: 'AureliaDevtoolsHook' },
  'hook-plugins': { bar: 20000, name: 'AureliaDevtoolsHookPlugins' },
  'hook-agents': { bar: 30000, name: 'AureliaDevtoolsHookAgents' }
};

export default defineConfig(({ mode }) => {
  const production = mode === 'production';
  const define = mode === 'prehook' ? {} : { __HOOK_BUILD__: JSON.stringify(hookBuildStamp()) };

  const pageScript = PAGE_SCRIPTS[mode];
  if (pageScript) {
    // Page-side hook: a self-contained IIFE evaluated inside the inspected
    // page, so it must not emit import statements or top-level declarations
    // Minified for the release, readable under `bun run start`
    return {
      plugins: [wrapHook(), letForConst(), sizeBar(`${mode}.js`, pageScript.bar)],
      define,
      build: {
        emptyOutDir: false,
        sourcemap: false,
        target: 'chrome111',
        minify: process.argv.includes('--watch') ? false : 'esbuild',
        outDir: 'dist/build',
        lib: {
          entry: resolve(__dirname, `src/${mode}/index.ts`),
          formats: ['iife'],
          name: pageScript.name,
          fileName: () => `${mode}.js`
        },
        // no Symbol.toStringTag on the export object: nobody reads it
        rollupOptions: { output: { generatedCode: { symbols: false } } }
      }
    };
  }

  if (mode === 'prehook') {
    // MAIN-world content script: a separate IIFE so Rollup cannot move shared
    // code into a chunk that a content script would have to import
    return {
      plugins: [letForConst(), sizeBar('prehook.js', 4096)],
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
